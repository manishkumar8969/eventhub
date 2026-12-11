const app = require('./app');
const config = require('./config/env');
const { connectDB } = require('./config/db');

const startServer = async () => {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  await connectDB();
  console.log('Connected to MongoDB');

  app.listen(config.port, () => {
    console.log(`EventHub API listening on port ${config.port} (${config.nodeEnv})`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start EventHub server:', err.message);
  process.exit(1);
});
