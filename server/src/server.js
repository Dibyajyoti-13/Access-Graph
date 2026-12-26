import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { loadEnv } from './config/env.js';

const config = loadEnv();
const app = createApp(config);

async function start() {
  try {
    await connectDb(config.MONGODB_URI);
    console.log(`[db] connected to ${config.MONGODB_URI}`);

    const server = app.listen(config.PORT, () => {
      console.log(`[api] AccessGraph listening on http://localhost:${config.PORT}`);
    });

    const shutdown = async () => {
      console.log('\n[api] shutting down...');
      server.close(async () => {
        await disconnectDb();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[startup] failed:', err.message);
    process.exit(1);
  }
}

start();
