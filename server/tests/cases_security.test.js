import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Case } from '../src/models/index.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/accessgraph_test_cases_sec';

describe('Security regression tests: /api/cases (S5147 NoSQL injection)', () => {
  const app = createApp({ NODE_ENV: 'test', MONGODB_URI: TEST_DB_URI });

  beforeAll(async () => {
    await connectDb(TEST_DB_URI);
  });

  beforeEach(async () => {
    await mongoose.connection.db.collection('cases').deleteMany({});
    await Case.syncIndexes();
    await Case.create([
      { caseId: 'CASE-OPEN-1', title: 'Open case', status: 'open', severity: 'high' },
      { caseId: 'CASE-PROG-1', title: 'In progress case', status: 'in_progress', severity: 'medium' },
      { caseId: 'CASE-CLOSED-1', title: 'Closed case', status: 'closed', severity: 'low' }
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDb();
  });

  it('allows omitting status and filtering by valid allowlisted statuses', async () => {
    const all = await request(app).get('/api/cases');
    expect(all.status).toBe(200);
    expect(all.body.count).toBe(3);

    for (const status of ['open', 'in_progress', 'closed']) {
      const res = await request(app).get(`/api/cases?status=${status}`);
      expect(res.status).toBe(200);
      expect(res.body.count).toBe(1);
      expect(res.body.cases[0].status).toBe(status);
    }
  });

  it('rejects MongoDB operator injection objects ($ne, $gt, $where, $regex) with 400', async () => {
    const payloads = [
      '/api/cases?status[$ne]=closed',
      '/api/cases?status[$gt]=',
      '/api/cases?status[$where]=1',
      '/api/cases?status[$regex]=.*'
    ];

    for (const url of payloads) {
      const res = await request(app).get(url);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid query parameters');
    }
  });

  it('rejects HTTP parameter pollution arrays and invalid status strings with 400', async () => {
    const hpp = await request(app).get('/api/cases?status=open&status=closed');
    expect(hpp.status).toBe(400);
    expect(hpp.body.error).toBe('Invalid query parameters');

    const invalid = await request(app).get('/api/cases?status=escalated');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toBe('Invalid query parameters');
  });

  it('rejects malformed caseId path parameters with 400', async () => {
    const res = await request(app).get('/api/cases/bad$id');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid caseId parameter');
  });
});
