// Chạy tuần tự docs/postman/JobUTT.postman_collection.json qua Newman trên MongoDB tạm cô lập.
// Fail nếu có bất kỳ lỗi assertion/vận chuyển nào hoặc tổng số assertion === 0.
const { execFileSync, spawn } = require('node:child_process');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');

const repoRoot = join(__dirname, '../..');
const collectionPath = join(repoRoot, 'docs/postman/JobUTT.postman_collection.json');

const secret = () => randomBytes(24).toString('hex');
const rootPassword = secret();
const adminPassword = 'AdminPostman@2026';

const testEnv = {
  ...process.env,
  NODE_ENV: 'test',
  REQUIRE_EMAIL_VERIFICATION: 'false',
  JWT_SECRET: secret(),
  SEED_ADMIN_EMAIL: 'admin@jobutt.edu.vn',
  SEED_ADMIN_PASSWORD: adminPassword,
  MONGO_REPORT_ROLE_MANAGED: 'local',
  VERCEL: '',
  FRONTEND_URL: 'http://localhost:5173',
};

function docker(args, options = {}) {
  return execFileSync('docker', args, { encoding: 'utf8', ...options }).trim();
}

function runNpm(script) {
  execFileSync(process.execPath, [process.env.npm_execpath, 'run', script], {
    cwd: join(repoRoot, 'backend'),
    stdio: 'inherit',
    env: testEnv,
  });
}

async function main() {
  const id = docker(
    [
      'run', '--rm', '-d', '-p', '127.0.0.1::27017', '--label', 'jobutt.test=postman',
      '-e', 'MONGO_INITDB_ROOT_USERNAME=admin', '-e', 'MONGO_INITDB_ROOT_PASSWORD',
      '-e', 'JOBUTT_INIT_DB=jobutt_test', '--entrypoint', 'bash', 'mongo:7.0', '-ec',
      'openssl rand -base64 64 > /tmp/rs-key && chmod 400 /tmp/rs-key && chown 999:999 /tmp/rs-key && ' +
        'exec docker-entrypoint.sh mongod --replSet rs0 --keyFile /tmp/rs-key --bind_ip_all --oplogSize 128',
    ],
    { env: { ...process.env, MONGO_INITDB_ROOT_PASSWORD: rootPassword } }
  );

  const shell = (input) =>
    docker(
      [
        'exec', '-i', id, 'bash', '-ec',
        'exec mongosh --quiet -u admin -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --file /dev/stdin',
      ],
      { input, stdio: ['pipe', 'pipe', 'pipe'], timeout: 15000 }
    );

  try {
    const mapping = /^127\.0\.0\.1:(\d+)$/.exec(docker(['port', id, '27017/tcp']));
    if (!mapping) throw new Error('Không lấy được cổng loopback tạm');
    const address = '@127.0.0.1:' + mapping[1] + '/jobutt_test?directConnection=true&replicaSet=rs0&authSource=';
    testEnv.MONGO_ADMIN_URI = 'mongodb://admin:' + rootPassword + address + 'admin';
    testEnv.MONGO_APP_URI = 'mongodb://jobutt_app_rw:AppPassword123' + address + 'jobutt_test';
    testEnv.MONGO_REPORT_URI = 'mongodb://jobutt_report_ro:ReportPassword123' + address + 'jobutt_test';

    let ready = false;
    for (let i = 0; i < 40 && !ready; i += 1) {
      await wait(1000);
      try {
        ready = shell(`
          const hello = db.hello();
          if (hello.setName === 'rs0' && hello.isWritablePrimary) print('PRIMARY');
          else if (hello.isreplicaset) rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'localhost:27017' }] });
        `).includes('PRIMARY');
      } catch {}
    }
    if (!ready) throw new Error('MongoDB tạm chưa sẵn sàng');

    shell(readFileSync(join(repoRoot, 'docker/init-users.js'), 'utf8'));
    runNpm('migrate:up');
    runNpm('seed:admin');

    Object.assign(process.env, testEnv);
    const app = require('../dist/app.js').default;
    const { connectDatabase, disconnectDatabase } = require('../dist/config/db.js');
    await connectDatabase();
    const server = app.listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
      const { existsSync } = require('node:fs');
      const npxCli = join(require('node:path').dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');
      const newmanArgs = [
        '--yes', 'newman@6.2.3', 'run', collectionPath,
        '--env-var', `baseUrl=${baseUrl}`,
        '--env-var', `adminPassword=${adminPassword}`,
        '--timeout-request', '10000',
        '--reporters', 'cli,json',
        '--reporter-json-export', join(repoRoot, 'backend/.newman-summary.json'),
      ];
      const useNpxCli = process.platform === 'win32' && existsSync(npxCli);
      const child = useNpxCli
        ? spawn(process.execPath, [npxCli, ...newmanArgs], {
            cwd: join(repoRoot, 'backend'),
            stdio: 'inherit',
            env: testEnv,
          })
        : spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', newmanArgs, {
            cwd: join(repoRoot, 'backend'),
            stdio: 'inherit',
            env: testEnv,
            shell: process.platform === 'win32',
          });
      const [exitCode] = await once(child, 'close');
      if (exitCode !== 0) {
        throw new Error(`Newman thoát với mã lỗi ${exitCode}`);
      }
      const reportPath = join(repoRoot, 'backend/.newman-summary.json');
      const summary = JSON.parse(readFileSync(reportPath, 'utf8'));
      try { require('node:fs').unlinkSync(reportPath); } catch {}
      const stats = summary.run?.stats ?? {};
      const totalReqs = stats.requests?.total ?? 0;
      const totalAsserts = stats.assertions?.total ?? 0;
      const failedAsserts = stats.assertions?.failed ?? 0;
      const failures = (summary.run?.failures ?? []).length;
      console.log(
        `[test:postman] Requests=${totalReqs} | Assertions=${totalAsserts} | FailedAssertions=${failedAsserts} | Failures=${failures}`
      );
      if (totalAsserts === 0 || failedAsserts > 0 || failures > 0) {
        throw new Error(`Newman thất bại: assertions=${totalAsserts}, failed=${failedAsserts}, failures=${failures}`);
      }
    } finally {
      server.close();
      await disconnectDatabase();
    }
  } finally {
    docker(['stop', id]);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
