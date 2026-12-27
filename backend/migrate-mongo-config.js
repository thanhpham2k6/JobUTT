const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const mongoAdminUri = process.env.MONGO_ADMIN_URI;

if (!mongoAdminUri) {
  throw new Error('Missing MONGO_ADMIN_URI in backend/.env');
}

// Use the same explicit database as the application, including isolated test DBs.
const { MongoClient } = require('mongoose').mongo;
const databaseName = new MongoClient(mongoAdminUri).options.dbName;
if (!/^jobutt_[a-z0-9_]+$/.test(databaseName) ||
    (process.env.MONGO_APP_URI && new MongoClient(process.env.MONGO_APP_URI).options.dbName !== databaseName)) {
  throw new Error('MONGO_ADMIN_URI and MONGO_APP_URI must explicitly target the same jobutt_* database.');
}

const config = {
  mongodb: {
    url: mongoAdminUri,
    databaseName,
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
