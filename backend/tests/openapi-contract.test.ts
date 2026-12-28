import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import yaml from 'yaml';
import app from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import {
  assertSeededBaselineIntact,
  CollectionSnapshot,
  getCollectionCounts,
  SuiteTracker,
} from './helpers/test-context';

interface PostmanItem {
  name: string;
  item?: PostmanItem[];
  event?: Array<{ listen: string; script?: { exec?: string[] } }>;
  request?: { method?: string; url?: unknown };
}

function flattenPostmanRequests(items: PostmanItem[]): PostmanItem[] {
  const out: PostmanItem[] = [];
  for (const item of items) {
    if (Array.isArray(item.item)) {
      out.push(...flattenPostmanRequests(item.item));
    } else if (item.request) {
      out.push(item);
    }
  }
  return out;
}

describe('Hợp đồng OpenAPI & Postman Collection', () => {
  const tracker = new SuiteTracker('contract');
  let baseline: CollectionSnapshot;
  let hrToken: string;

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    const admin = await tracker.loginAsAdmin();
    const hr = await tracker.registerAccount({ role: 'HR', prefix: 'contract-hr' });
    await tracker.createVerifiedCompanyForHr(hr.token, admin.token, { prefix: 'contract-co' });
    hrToken = hr.token;
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  it('OpenAPI khai báo đủ 28 paths / 39 ops, mọi route {id} đều có 400 và chặn ID/status sai', async () => {
    const specPath = path.resolve(__dirname, '../docs/openapi.yaml');
    const doc = yaml.parse(fs.readFileSync(specPath, 'utf8')) as {
      paths: Record<string, Record<string, { responses?: Record<string, unknown> }>>;
    };
    const pathNames = Object.keys(doc.paths);
    const httpMethods = ['get', 'post', 'put', 'patch', 'delete'];
    let opCount = 0;
    const missing400OnParamRoutes: string[] = [];
    for (const p of pathNames) {
      for (const m of Object.keys(doc.paths[p])) {
        if (httpMethods.includes(m.toLowerCase())) {
          opCount += 1;
          if (p.includes('{') && !doc.paths[p][m]?.responses?.['400']) {
            missing400OnParamRoutes.push(`${m.toUpperCase()} ${p}`);
          }
        }
      }
    }
    expect(pathNames.length).toBe(28);
    expect(opCount).toBe(39);
    expect(missing400OnParamRoutes).toEqual([]);
    expect(doc.paths['/interviews']?.get?.responses?.['400']).toBeDefined();

    const invalidRes = await request(app)
      .get('/api/interviews?status=INVALID')
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(400);
    expect(invalidRes.body.code).toBe('VALIDATION_ERROR');

    const badJobRes = await request(app).get('/api/jobs/invalid').expect(400);
    expect(badJobRes.body.code).toBe('VALIDATION_ERROR');

    const badCompanyRes = await request(app).get('/api/companies/invalid').expect(400);
    expect(badCompanyRes.body.code).toBe('VALIDATION_ERROR');
  });

  it('100% request trong Postman Collection đều có pm.test assertion', () => {
    const colPath = path.resolve(__dirname, '../../docs/postman/JobUTT.postman_collection.json');
    const col = JSON.parse(fs.readFileSync(colPath, 'utf8')) as { item: PostmanItem[] };
    const requests = flattenPostmanRequests(col.item);
    expect(requests.length).toBeGreaterThanOrEqual(45);
    const missingAssertions = requests.filter((req) => {
      const testEvent = (req.event ?? []).find((e) => e.listen === 'test');
      const code = (testEvent?.script?.exec ?? []).join('\n');
      return !code.includes('pm.test(');
    });
    expect(missingAssertions.map((r) => r.name)).toEqual([]);
  });
});
