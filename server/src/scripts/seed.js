import { connectDb, disconnectDb } from '../config/db.js';
import { loadEnv } from '../config/env.js';
import { seedSyntheticData } from '../services/ingestionService.js';

async function main() {
  const config = loadEnv();
  await connectDb(config.MONGODB_URI);
  const result = await seedSyntheticData();
  console.log('[seed] synthetic dataset ingested:', JSON.stringify(result, null, 2));
  await disconnectDb();
}

main().catch((err) => {
  console.error('[seed] failed:', err.message);
  process.exit(1);
});
