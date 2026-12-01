const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const mongoAdminUri = process.env.MONGO_ADMIN_URI;

if (!mongoAdminUri) {
  throw new Error('Missing MONGO_ADMIN_URI in backend/.env');
}

const config = {
  mongodb: {
    url: mongoAdminUri,
    databaseName: 'jobutt_db',
    options: {},
  },
  migrationsDir: 'migrations',
  changelogCollectionName: 'changelog',
  lockCollectionName: 'changelog_lock',
  lockTtl: 0,
  migrationFileExtension: '.js',
  useFileHash: false,
  moduleSystem: 'commonjs',
};

module.exports = config;
