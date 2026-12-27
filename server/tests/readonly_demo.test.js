import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/accessgraph_test_readonly';

describe('Read-only demo mode', () => {
  const app = createApp({
    NODE_ENV: 'test',
    MONGODB_URI: TEST_DB_URI,
    READ_ONLY_DEMO: true
  });

  beforeAll(async () => {
    await connectDb(TEST_DB_URI);
  });

  afterAll(async () => {
    await disconnectDb();
  });

  it('reports readOnlyDemo: true on GET /api/health and allows reads', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.readOnlyDemo).toBe(true);

    const eventsRes = await request(app).get('/api/events');
    expect(eventsRes.status).toBe(200);
  });

  it('blocks all mutating API requests with 403', async () => {
    for (const [method, path] of [
      ['post', '/api/ingest/seed'],
      ['post', '/api/ingest/json'],
      ['post', '/api/findings/run'],
      ['post', '/api/cases'],
      ['patch', '/api/cases/CASE-1'],
      ['patch', '/api/findings/RULE-001/status'],
      ['post', '/api/cases/CASE-1/notes']
    ]) {
      const res = await request(app)[method](path).send({});
      expect(res.status).toBe(403);
      expect(res.body.readOnlyDemo).toBe(true);
    }
  });
});
