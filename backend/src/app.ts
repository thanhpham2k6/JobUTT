import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { connectDatabase } from './config/db';
import { env } from './config/env';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware';
import apiRoutes from './routes';
import { AppError } from './utils/app-error';

const app = express();

let openApiSpec: Record<string, unknown> = {
  openapi: '3.0.3',
  info: { title: 'JobUTT API', version: '1.0.0' },
  paths: {},
};
try {
  openApiSpec = YAML.parse(
    fs.readFileSync(path.join(__dirname, '../docs/openapi.yaml'), 'utf8')
  ) as Record<string, unknown>;
} catch {
  try {
    openApiSpec = YAML.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'docs/openapi.yaml'), 'utf8')
    ) as Record<string, unknown>;
  } catch {
    // Keep minimal fallback spec
  }
}

const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isAllowedOrigin(origin: string): boolean {
  for (const pattern of allowedOrigins) {
    if (pattern === '*' || pattern === origin) return true;
    if (pattern.includes('*')) {
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      if (new RegExp(`^${escaped}$`, 'i').test(origin)) return true;
    }
  }
  return false;
}

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin(origin, callback) {
      // Cho phép request không kèm Origin (Swagger, Postman, curl, server-to-server)
      // và mọi origin nằm trong CORS_ORIGIN (hỗ trợ cả wildcard như https://*.vercel.app)
      if (!origin || isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(`Origin không được phép truy cập CORS: ${origin}`, 403, 'CORS_FORBIDDEN'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.VERCEL) {
  app.use(async (_req, _res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (err) {
      next(err);
    }
  });
}

app.get('/api/docs.json', (_req, res) => {
  res.status(200).json(openApiSpec);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
  customSiteTitle: 'JobUTT API Documentation',
}));

app.use('/api', apiRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
