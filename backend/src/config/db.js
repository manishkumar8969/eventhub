const mongoose = require('mongoose');
const config = require('./env');

const connectDB = async (uri = config.mongoUri) => {
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
};

const disconnectDB = async () => {
  await mongoose.disconnect();
};

module.exports = { connectDB, disconnectDB };
