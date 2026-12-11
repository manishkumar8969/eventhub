const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

let replSet;

const ensureTestEnv = () => {
  process.env.NODE_ENV = 'test';
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'test-only-jwt-secret-eventhub';
  }
  if (!process.env.JWT_EXPIRES_IN) {
    process.env.JWT_EXPIRES_IN = '1d';
  }
  if (!process.env.MONGOMS_DOWNLOAD_DIR) {
    process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(
      __dirname,
      '../../node_modules/.cache/mongodb-memory-server'
    );
  }
};

const connectTestDB = async () => {
  ensureTestEnv();
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
    binary: {
      downloadDir: process.env.MONGOMS_DOWNLOAD_DIR,
    },
  });
  const uri = replSet.getUri();
  await mongoose.connect(uri);
  return uri;
};

const clearTestDB = async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
};

const closeTestDB = async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
};

module.exports = {
  ensureTestEnv,
  connectTestDB,
  clearTestDB,
  closeTestDB,
};
