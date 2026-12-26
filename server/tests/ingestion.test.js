import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import {
  Event,
  Identity,
  IngestionBatch,
  PermissionChange,
  Resource,
  Session
} from '../src/models/index.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/accessgraph_test_ingest';

describe('Milestone 2: Models, Synthetic Seed & JSON/CSV Ingestion', () => {
  const app = createApp({
    NODE_ENV: 'test',
    MONGODB_URI: TEST_DB_URI,
    MAX_UPLOAD_BYTES: 64 * 1024
  });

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
      PermissionChange.syncIndexes(),
      IngestionBatch.syncIndexes()
    ]);
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDb();
  });

  it('seeds synthetic data idempotently across identities, resources, sessions, events, and permission changes', async () => {
    const first = await request(app).post('/api/ingest/seed');
    expect(first.status).toBe(201);
    expect(first.body.insertedCount).toBe(20);
    expect(first.body.duplicateCount).toBe(0);
    expect(first.body.errorCount).toBe(0);
    expect(first.body.isSynthetic).toBe(true);

    expect(await Identity.countDocuments()).toBe(5);
    expect(await Resource.countDocuments()).toBe(6);
    expect(await Event.countDocuments()).toBe(20);
    expect(await PermissionChange.countDocuments()).toBe(2);
    expect(await Session.countDocuments()).toBeGreaterThanOrEqual(5);

    // Re-running seed must NOT duplicate events or permission changes
    const second = await request(app).post('/api/ingest/seed');
    expect(second.status).toBe(201);
    expect(second.body.insertedCount).toBe(0);
    expect(second.body.duplicateCount).toBe(20);
    expect(await Event.countDocuments()).toBe(20);
    expect(await PermissionChange.countDocuments()).toBe(2);
  });

  it('ingests JSON events, records row errors, preserves raw + timestamps, and deduplicates re-imports', async () => {
    const payload = {
      source: 'test-json',
      fileName: 'sample.json',
      events: [
        {
          eventId: 'evt-j-1',
          occurredAt: '2026-12-20T10:00:00.000Z',
          eventType: 'resource_read',
          action: 's3:GetObject',
          outcome: 'success',
          actor: {
            identityId: 'usr-test',
            principal: 'tester@example.local',
            displayName: 'Test User',
            type: 'user'
          },
          sessionId: 'sess-t-1',
          resource: {
            resourceId: 'res-b-1',
            name: 'test-bucket',
            type: 'bucket',
            sensitivity: 'high'
          },
          network: { ip: '192.0.2.10', geo: 'IN-KA' },
          customSourceField: 'preserve-me'
        },
        {
          // invalid: missing occurredAt and action
          eventId: 'evt-bad-1'
        }
      ]
    };

    const first = await request(app).post('/api/ingest/json').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.insertedCount).toBe(1);
    expect(first.body.errorCount).toBe(1);
    expect(first.body.duplicateCount).toBe(0);

    const saved = await Event.findOne({ source: 'test-json', eventId: 'evt-j-1' }).lean();
    expect(saved).not.toBeNull();
    expect(saved.recordKind).toBe('observed_event');
    expect(saved.occurredAt.toISOString()).toBe('2026-12-20T10:00:00.000Z');
    expect(saved.ingestedAt).toBeInstanceOf(Date);
    expect(saved.raw.customSourceField).toBe('preserve-me');

    // Re-import exact same payload -> 0 inserted, 1 duplicate
    const reimport = await request(app).post('/api/ingest/json').send(payload);
    expect(reimport.status).toBe(201);
    expect(reimport.body.insertedCount).toBe(0);
    expect(reimport.body.duplicateCount).toBe(1);
    expect(await Event.countDocuments({ source: 'test-json' })).toBe(1);
  });

  it('ingests CSV events via raw text/csv and deduplicates on re-import', async () => {
    const csv = [
      'eventId,occurredAt,eventType,action,outcome,actorIdentityId,actorPrincipal,sessionId,resourceId,resourceType,resourceSensitivity,sourceIp,geo',
      'evt-c-1,2026-12-21T09:00:00Z,auth_login,sso:Login,success,usr-csv,csv@example.local,sess-c-1,,,,203.0.113.5,US-NY',
      'evt-c-2,2026-12-21T09:05:00Z,resource_export,db:Export,success,usr-csv,csv@example.local,sess-c-1,res-db-1,database,critical,203.0.113.5,US-NY'
    ].join('\n');

    const first = await request(app)
      .post('/api/ingest/csv?source=test-csv&fileName=demo.csv')
      .set('Content-Type', 'text/csv')
      .send(csv);

    expect(first.status).toBe(201);
    expect(first.body.insertedCount).toBe(2);
    expect(first.body.duplicateCount).toBe(0);
    expect(first.body.errorCount).toBe(0);

    const second = await request(app)
      .post('/api/ingest/csv?source=test-csv&fileName=demo.csv')
      .set('Content-Type', 'text/csv')
      .send(csv);

    expect(second.status).toBe(201);
    expect(second.body.insertedCount).toBe(0);
    expect(second.body.duplicateCount).toBe(2);
  });

  it('enforces append-only protection on Event and PermissionChange', async () => {
    await request(app).post('/api/ingest/seed');

    await expect(
      Event.updateOne({ eventId: 'syn-evt-001' }, { $set: { action: 'tampered' } })
    ).rejects.toThrow(/append-only/i);

    await expect(
      Event.deleteOne({ eventId: 'syn-evt-001' })
    ).rejects.toThrow(/append-only/i);

    await expect(
      PermissionChange.updateOne({}, { $set: { permission: 'tampered' } })
    ).rejects.toThrow(/append-only/i);

    await expect(
      PermissionChange.deleteMany({})
    ).rejects.toThrow(/append-only/i);
  });

  it('filters observed events via GET /api/events and rejects oversized payloads with 413', async () => {
    await request(app).post('/api/ingest/seed');

    const res = await request(app).get('/api/events?identityId=usr-dave&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.recordKind).toBe('observed_event');
    expect(res.body.count).toBeGreaterThan(0);
    expect(res.body.events.every((e) => e.actor.identityId === 'usr-dave')).toBe(true);

    const tooBig = 'a'.repeat(70 * 1024);
    const bigRes = await request(app)
      .post('/api/ingest/csv')
      .set('Content-Type', 'text/csv')
      .send(tooBig);
    expect(bigRes.status).toBe(413);
  });
});
