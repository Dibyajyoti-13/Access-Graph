import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Event, Identity, PermissionChange, Resource, Session } from '../src/models/index.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/accessgraph_test_m3_m4';

describe('Milestones 3 & 4: Correlation, Timeline & Permission History', () => {
  const app = createApp({ NODE_ENV: 'test', MONGODB_URI: TEST_DB_URI });

  beforeAll(async () => {
    await connectDb(TEST_DB_URI);
  });

  beforeEach(async () => {
    const db = mongoose.connection.db;
    for (const coll of ['events', 'identities', 'resources', 'sessions', 'permissionchanges', 'ingestionbatches']) {
      await db.collection(coll).deleteMany({});
    }
    await Promise.all([
      Event.syncIndexes(),
      Identity.syncIndexes(),
      Resource.syncIndexes(),
      Session.syncIndexes(),
      PermissionChange.syncIndexes()
    ]);
    await request(app).post('/api/ingest/seed');
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDb();
  });

  it('lists identities with aggregated activity stats and returns identity detail', async () => {
    const listRes = await request(app).get('/api/identities');
    expect(listRes.status).toBe(200);
    expect(listRes.body.recordKind).toBe('observed_identity');
    expect(listRes.body.count).toBe(5);

    const dave = listRes.body.identities.find((i) => i.identityId === 'usr-dave');
    expect(dave).toBeDefined();
    expect(dave.stats.eventCount).toBe(4);
    expect(dave.stats.sensitiveEventCount).toBeGreaterThanOrEqual(2);

    const detailRes = await request(app).get('/api/identities/usr-dave');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.identity.identityId).toBe('usr-dave');
    expect(detailRes.body.sessions.length).toBe(1);
    expect(detailRes.body.summary.uniqueIps).toContain('198.51.100.44');

    const missing = await request(app).get('/api/identities/no-such-user');
    expect(missing.status).toBe(404);
  });

  it('lists sessions and correlates events inside a session detail', async () => {
    const sessList = await request(app).get('/api/sessions?identityId=usr-carol');
    expect(sessList.status).toBe(200);
    expect(sessList.body.count).toBe(2);

    const detail = await request(app).get('/api/sessions/sess-dave-01');
    expect(detail.status).toBe(200);
    expect(detail.body.session.sessionId).toBe('sess-dave-01');
    expect(detail.body.events.length).toBe(4);
    expect(detail.body.resourcesTouched.some((r) => r.resourceId === 'res-prod-payroll-db')).toBe(true);
  });

  it('returns chronological activity timeline with outcome/eventType summaries', async () => {
    const res = await request(app).get('/api/timeline?identityId=svc-ci-deploy');
    expect(res.status).toBe(200);
    expect(res.body.recordKind).toBe('observed_event');
    expect(res.body.count).toBe(4);
    expect(res.body.summary.byOutcome.denied).toBe(3);
    expect(res.body.summary.byOutcome.success).toBe(1);
  });

  it('returns immutable permission history and computes effective permissions', async () => {
    const histRes = await request(app).get('/api/permissions/history?targetIdentityId=usr-dave');
    expect(histRes.status).toBe(200);
    expect(histRes.body.count).toBe(2);

    const idPermRes = await request(app).get('/api/permissions/identities/usr-dave');
    expect(idPermRes.status).toBe(200);
    expect(idPermRes.body.changeCount).toBe(2);
    expect(idPermRes.body.escalationCount).toBe(1);
    // role:prod-admin was attached then detached, so effective permissions return to baseline
    expect(idPermRes.body.effectivePermissions).toContain('role:readonly-docs');
    expect(idPermRes.body.effectivePermissions).not.toContain('role:prod-admin');
  });

  it('returns privilege escalations correlated with subsequent sensitive resource access', async () => {
    const escRes = await request(app).get('/api/permissions/escalations?windowMinutes=60');
    expect(escRes.status).toBe(200);
    expect(escRes.body.count).toBe(1);
    expect(escRes.body.escalations[0].targetIdentityId).toBe('usr-dave');
    expect(escRes.body.escalations[0].permission).toBe('role:prod-admin');
    expect(escRes.body.escalations[0].subsequentSensitiveEventCount).toBeGreaterThanOrEqual(2);
  });
});
