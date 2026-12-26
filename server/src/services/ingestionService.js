import {
  Event,
  Identity,
  IngestionBatch,
  PermissionChange,
  Resource,
  Session
} from '../models/index.js';
import { normalizeIncomingEvent } from './eventNormalizer.js';
import { generateSyntheticDataset } from './syntheticGenerator.js';

const MAX_RECORDED_ERRORS = 50;

async function upsertObservedEntities(eventDoc, authMethod) {
  const { actor, resource, sessionId, network, occurredAt, isSynthetic, eventType } = eventDoc;

  await Identity.updateOne(
    { identityId: actor.identityId },
    {
      $setOnInsert: {
        identityId: actor.identityId,
        principal: actor.principal,
        displayName: actor.displayName || actor.identityId,
        type: actor.type || 'user',
        isSynthetic
      },
      $min: { firstSeenAt: occurredAt },
      $max: { lastSeenAt: occurredAt }
    },
    { upsert: true }
  );

  if (resource?.resourceId) {
    await Resource.updateOne(
      { resourceId: resource.resourceId },
      {
        $setOnInsert: {
          resourceId: resource.resourceId,
          name: resource.name || resource.resourceId,
          type: resource.type || 'other',
          sensitivity: resource.sensitivity || 'low',
          isSynthetic
        }
      },
      { upsert: true }
    );
  }

  if (sessionId) {
    const update = {
      $setOnInsert: {
        sessionId,
        identityId: actor.identityId,
        sourceIp: network?.ip || null,
        userAgent: network?.userAgent || null,
        geo: network?.geo || null,
        authMethod: authMethod || 'unknown',
        isSynthetic
      },
      $min: { startedAt: occurredAt },
      $max: { lastActivityAt: occurredAt },
      $inc: { eventCount: 1 }
    };

    if (eventType === 'auth_logout') {
      update.$set = { endedAt: occurredAt };
    }

    await Session.updateOne({ sessionId }, update, { upsert: true });
  }
}

async function appendPermissionChangeIfPresent(eventDoc, permissionChange) {
  if (!permissionChange) return;

  const targetId = eventDoc.targetIdentityId || eventDoc.actor.identityId;
  const changeId = `${eventDoc.source}:${eventDoc.eventId}:${permissionChange.permission}`;

  try {
    await PermissionChange.create({
      changeId,
      source: eventDoc.source,
      sourceEventId: eventDoc.eventId,
      occurredAt: eventDoc.occurredAt,
      ingestedAt: new Date(),
      actorIdentityId: eventDoc.actor.identityId,
      targetIdentityId: targetId,
      resourceId: eventDoc.resource?.resourceId || null,
      changeType: permissionChange.changeType,
      permission: permissionChange.permission,
      previousState: permissionChange.previousState ?? [],
      newState: permissionChange.newState ?? [],
      isEscalation: Boolean(permissionChange.isEscalation),
      reason: permissionChange.reason ?? null,
      isSynthetic: eventDoc.isSynthetic
    });
  } catch (err) {
    // Idempotent: ignore duplicate permission change records from re-imports
    if (err.code !== 11000) {
      throw err;
    }
  }
}

export async function ingestEvents({
  source,
  format,
  fileName = null,
  records = [],
  isSynthetic = true
}) {
  const batch = await IngestionBatch.create({
    source,
    format,
    fileName,
    totalReceived: records.length,
    isSynthetic
  });

  let insertedCount = 0;
  let duplicateCount = 0;
  let errorCount = 0;
  const rowErrors = [];

  for (let i = 0; i < records.length; i++) {
    const normalized = normalizeIncomingEvent(records[i], {
      source,
      isSynthetic,
      batchId: batch._id
    });

    if (!normalized.ok) {
      errorCount++;
      if (rowErrors.length < MAX_RECORDED_ERRORS) {
        rowErrors.push({ row: i + 1, message: normalized.error });
      }
      continue;
    }

    try {
      await Event.create(normalized.event);
      insertedCount++;
      await upsertObservedEntities(normalized.event, normalized.authMethod);
      await appendPermissionChangeIfPresent(normalized.event, normalized.permissionChange);
    } catch (err) {
      if (err.code === 11000) {
        duplicateCount++;
      } else {
        errorCount++;
        if (rowErrors.length < MAX_RECORDED_ERRORS) {
          rowErrors.push({ row: i + 1, message: err.message });
        }
      }
    }
  }

  batch.insertedCount = insertedCount;
  batch.duplicateCount = duplicateCount;
  batch.errorCount = errorCount;
  batch.rowErrors = rowErrors;
  await batch.save();

  return {
    batchId: batch._id.toString(),
    source,
    format,
    fileName,
    totalReceived: records.length,
    insertedCount,
    duplicateCount,
    errorCount,
    rowErrors,
    isSynthetic,
    ingestedAt: batch.ingestedAt
  };
}

export async function seedSyntheticData() {
  const { identities, resources, events } = generateSyntheticDataset();

  for (const identity of identities) {
    await Identity.updateOne(
      { identityId: identity.identityId },
      { $setOnInsert: identity },
      { upsert: true }
    );
  }

  for (const resource of resources) {
    await Resource.updateOne(
      { resourceId: resource.resourceId },
      { $setOnInsert: resource },
      { upsert: true }
    );
  }

  const batchResult = await ingestEvents({
    source: 'synthetic-seed',
    format: 'seed',
    fileName: 'syntheticGenerator.js',
    records: events,
    isSynthetic: true
  });

  return {
    identitiesSeeded: identities.length,
    resourcesSeeded: resources.length,
    ...batchResult
  };
}
