// Chạy từ "npm run test:isolated". Container tạm không gắn volume của dự án.
const { execFileSync, spawn } = require('node:child_process');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { readFileSync, mkdtempSync, unlinkSync, rmdirSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');

const secret = () => randomBytes(24).toString('hex');
const rootPassword = secret();
const testEnv = {
  ...process.env,
  NODE_ENV: 'test',
  REQUIRE_EMAIL_VERIFICATION: 'false',
  JWT_SECRET: secret(),
  SEED_ADMIN_EMAIL: 'admin@jobutt.edu.vn',
  SEED_ADMIN_PASSWORD: secret(),
  SEED_DEMO_PASSWORD: secret(),
  SEED_SHARED_PASSWORD: secret(),
  MONGO_REPORT_ROLE_MANAGED: 'local',
  STRESS_BASE_URL: '',
  VERCEL: '',
  FRONTEND_URL: 'http://localhost:5173',
};

function docker(args, options = {}) {
  return execFileSync('docker', args, { encoding: 'utf8', ...options }).trim();
}

function run(script, ...args) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', script, '--', ...args], {
    stdio: 'inherit', env: testEnv,
  });
}

async function runBrowser() {
  Object.assign(process.env, testEnv, { CORS_ORIGIN: 'http://127.0.0.1:4177' });
  require('tsx/cjs');
  const app = require('../src/app.ts').default;
  const { connectDatabase, disconnectDatabase } = require('../src/config/db.ts');
  await connectDatabase();
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const child = spawn(process.execPath, [process.env.npm_execpath, 'run', 'test:e2e:isolated'], {
      cwd: join(__dirname, '../../frontend'),
      stdio: 'inherit',
      env: {
        ...testEnv,
        JOBUTT_ISOLATED_API_URL: 'http://127.0.0.1:' + server.address().port + '/api',
      },
    });
    const [code] = await once(child, 'exit');
    if (code !== 0) throw Error('Playwright tích hợp thất bại');
  } finally {
    server.close();
    await disconnectDatabase();
  }
}

async function main() {
  const id = docker([
    'run', '--rm', '-d', '-p', '127.0.0.1::27017', '--label', 'jobutt.test=isolated',
    '-e', 'MONGO_INITDB_ROOT_USERNAME=admin', '-e', 'MONGO_INITDB_ROOT_PASSWORD',
    '-e', 'JOBUTT_INIT_DB=jobutt_test', '--entrypoint', 'bash', 'mongo:7.0', '-ec',
    'openssl rand -base64 64 > /tmp/rs-key && chmod 400 /tmp/rs-key && chown 999:999 /tmp/rs-key && ' +
    'exec docker-entrypoint.sh mongod --replSet rs0 --keyFile /tmp/rs-key --bind_ip_all --oplogSize 256',
  ], { env: { ...process.env, MONGO_INITDB_ROOT_PASSWORD: rootPassword } });
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error('Không lấy được ID container kiểm thử');
  const shell = (input) => docker([
    'exec', '-i', id, 'bash', '-ec',
    'exec mongosh --quiet -u admin -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --file /dev/stdin',
  ], { input, stdio: ['pipe', 'pipe', 'pipe'], timeout: 15000 });
  try {
    const mapping = /^127\.0\.0\.1:(\d+)$/.exec(docker(['port', id, '27017/tcp']));
    if (!mapping) throw Error('MongoDB test phải dùng cổng loopback tạm');
    const address = '@127.0.0.1:' + mapping[1] + '/jobutt_test?directConnection=true&replicaSet=rs0&authSource=';
    testEnv.MONGO_ADMIN_URI = 'mongodb://admin:' + rootPassword + address + 'admin';
    testEnv.MONGO_APP_URI = 'mongodb://jobutt_app_rw:AppPassword123' + address + 'jobutt_test';
    testEnv.MONGO_REPORT_URI = 'mongodb://jobutt_report_ro:ReportPassword123' + address + 'jobutt_test';

    let ready = false;
    for (let attempt = 0; attempt < 40 && !ready; attempt++) {
      await wait(1000);
      try {
        ready = shell(`
          const hello = db.hello();
          if (hello.setName === 'rs0' && hello.isWritablePrimary) print('PRIMARY');
          else if (hello.isreplicaset) rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'localhost:27017' }] });
        `).includes('PRIMARY');
      } catch { /* Docker entrypoint đang khởi tạo tài khoản và khởi động lại mongod. */ }
    }
    if (!ready) throw Error('MongoDB tạm chưa sẵn sàng. Kiểm tra Docker.');
    shell(readFileSync(join(__dirname, '../../docker/init-users.js'), 'utf8'));
    run('migrate:up');
    // Quy mô đề cương, gồm cả tài khoản ADMIN và làm tròn từng collection.
    run('seed:scale', ...(process.argv.includes('--500k') ? ['--scale=2.617788'] : []));
    const dir = mkdtempSync(join(tmpdir(), 'jobutt-test-'));
    const baseline = join(dir, 'baseline.json');
    try {
      run('db:verify', '--write-baseline=' + baseline);
      run('test:coverage', ...(process.env.JOBUTT_COVERAGE_DIR
        ? ['--coverageDirectory=' + process.env.JOBUTT_COVERAGE_DIR] : []));
      run('test:stress');
      run('test:stress', '--profile=proposal');
      run('db:verify', '--baseline=' + baseline);
      // Ca trình duyệt cố ý thêm hồ sơ vào DB dùng một lần sau khi so sánh.
      if (process.argv.includes('--browser')) await runBrowser();
    } finally {
      try { unlinkSync(baseline); } catch (err) { if (err.code !== 'ENOENT') throw err; }
      rmdirSync(dir);
    }
  } finally {
    docker(['stop', id]);
  }
}

main().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
