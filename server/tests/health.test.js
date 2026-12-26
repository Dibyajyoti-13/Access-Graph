import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/accessgraph_test';

describe('GET /api/health', () => {
  const app = createApp({ NODE_ENV: 'test', MONGODB_URI: TEST_DB_URI });

  beforeAll(async () => {
    await connectDb(TEST_DB_URI);
  });

  afterAll(async () => {
    await disconnectDb();
  });

  it('returns 200 with connected database status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.service).toBe('accessgraph-api');
    expect(res.body.status).toBe('ok');
    expect(res.body.dataNotice).toBe('synthetic-only');
    expect(res.body.db.connected).toBe(true);
    expect(res.body.db.state).toBe('connected');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not found');
  });
});
