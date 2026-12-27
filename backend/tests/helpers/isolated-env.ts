import { env } from '../../src/config/env';
import { databaseTarget } from '../../src/scripts/database-target';

// Không cho phép dọn dữ liệu test trên CSDL đang sử dụng.
const target = databaseTarget(env.MONGO_APP_URI, env.MONGO_REPORT_URI);
if (env.NODE_ENV !== 'test' || !target.test || !target.local) {
  throw new Error('Jest chỉ chạy trên jobutt_test* cục bộ. Dùng npm run test:isolated.');
}
