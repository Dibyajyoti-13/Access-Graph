import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import {
  Case,
  Event,
  Finding,
  Identity,
  PermissionChange,
  Resource,
  Session
} from '../src/models/index.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/accessgraph_test_m5_m7';

describe('Milestones 5, 6 & 7: Detection Rules, Cases & Access Graph', () => {
  const app = createApp({ NODE_ENV: 'test', MONGODB_URI: TEST_DB_URI });

  beforeAll(async () => {
    await connectDb(TEST_DB_URI);
  });

  beforeEach(async () => {
    const db = mongoose.connection.db;
    for (const coll of [
      'events',
      'identities',
      'resources',
      'sessions',
      'permissionchanges',
      'ingestionbatches',
      'findings',
      'cases'
    ]) {
      await db.collection(coll).deleteMany({});
    }
    await Promise.all([
      Event.syncIndexes(),
      Identity.syncIndexes(),
      Resource.syncIndexes(),
      Session.syncIndexes(),
      PermissionChange.syncIndexes(),
      Finding.syncIndexes(),
      Case.syncIndexes()
    ]);
    await request(app).post('/api/ingest/seed');
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDb();
  });

  it('runs all 3 explainable detection rules idempotently and separates findings from events', async () => {
    const rulesRes = await request(app).get('/api/findings/rules');
    expect(rulesRes.status).toBe(200);
    expect(rulesRes.body.count).toBe(3);

    const run1 = await request(app).post('/api/findings/run');
    expect(run1.status).toBe(200);
    expect(run1.body.recordKind).toBe('inferred_finding');
    expect(run1.body.createdCount).toBe(3);
    expect(run1.body.existingCount).toBe(0);

    const ruleIds = run1.body.findings.map((f) => f.ruleId).sort();
    expect(ruleIds).toEqual(['RULE-001', 'RULE-002', 'RULE-003']);

    // Re-running rules must not duplicate findings
    const run2 = await request(app).post('/api/findings/run');
    expect(run2.body.createdCount).toBe(0);
    expect(run2.body.existingCount).toBe(3);

    const firstId = run1.body.findings[0].findingId;
    const patchRes = await request(app)
      .patch(`/api/findings/${encodeURIComponent(firstId)}/status`)
      .send({ status: 'investigating' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.finding.status).toBe('investigating');
  });

  it('creates, updates, annotates, and retrieves investigation cases with linked findings and evidence', async () => {
    const runRes = await request(app).post('/api/findings/run');
    const finding = runRes.body.findings[0];

    const createRes = await request(app).post('/api/cases').send({
      title: 'Investigate privilege escalation on prod payroll',
      description: 'Review Dave temporary admin grant and export events.',
      severity: 'critical',
      findingIds: [finding.findingId],
      evidenceEventIds: finding.evidenceEventIds,
      tags: ['escalation', 'payroll']
    });
    expect(createRes.status).toBe(201);
    const caseId = createRes.body.case.caseId;

    const noteRes = await request(app)
      .post(`/api/cases/${caseId}/notes`)
      .send({ author: 'analyst-1', text: 'Confirmed no emergency change ticket exists.' });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.case.notes.length).toBe(1);

    const detailRes = await request(app).get(`/api/cases/${caseId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.findings.length).toBe(1);
    expect(detailRes.body.evidenceEvents.length).toBeGreaterThan(0);

    const closeRes = await request(app)
      .patch(`/api/cases/${caseId}`)
      .send({ status: 'closed' });
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.case.status).toBe('closed');
  });

  it('builds an access relationship graph connecting identities, sessions, resources, and findings', async () => {
    await request(app).post('/api/findings/run');
    const graphRes = await request(app).get('/api/graph');
    expect(graphRes.status).toBe(200);
    expect(graphRes.body.nodes.some((n) => n.type === 'identity')).toBe(true);
    expect(graphRes.body.nodes.some((n) => n.type === 'session')).toBe(true);
    expect(graphRes.body.nodes.some((n) => n.type === 'resource')).toBe(true);
    expect(graphRes.body.nodes.some((n) => n.type === 'finding')).toBe(true);
    expect(graphRes.body.edges.some((e) => e.kind === 'escalation')).toBe(true);
    expect(graphRes.body.edges.some((e) => e.kind === 'inferred')).toBe(true);
  });
});
