import mongoose from 'mongoose';
import { enforceAppendOnly } from './plugins/appendOnly.js';

export const EVENT_TYPES = [
  'auth_login',
  'auth_logout',
  'auth_mfa_challenge',
  'session_created',
  'resource_read',
  'resource_write',
  'resource_delete',
  'resource_export',
  'permission_grant',
  'permission_revoke',
  'role_assume',
  'role_change',
  'api_call',
  'other'
];

const eventSchema = new mongoose.Schema(
  {
    recordKind: {
      type: String,
      enum: ['observed_event'],
      default: 'observed_event',
      immutable: true
    },
    source: { type: String, required: true, trim: true },
    eventId: { type: String, required: true, trim: true },
    occurredAt: { type: Date, required: true, index: true },
    ingestedAt: { type: Date, required: true, default: () => new Date(), immutable: true },
    eventType: { type: String, enum: EVENT_TYPES, default: 'other', index: true },
    action: { type: String, required: true, trim: true },
    outcome: {
      type: String,
      enum: ['success', 'failure', 'denied', 'unknown'],
      default: 'unknown'
    },
    actor: {
      identityId: { type: String, required: true, index: true },
      principal: { type: String, required: true },
      displayName: { type: String, default: null },
      type: {
        type: String,
        enum: ['user', 'service_account', 'role'],
        default: 'user'
      }
    },
    targetIdentityId: { type: String, default: null, index: true },
    sessionId: { type: String, default: null, index: true },
    resource: {
      resourceId: { type: String, default: null, index: true },
      name: { type: String, default: null },
      type: {
        type: String,
        enum: ['bucket', 'database', 'secret', 'api', 'repo', 'iam_policy', 'vm', 'other'],
        default: 'other'
      },
      sensitivity: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical'],
        default: 'low'
      }
    },
    network: {
      ip: { type: String, default: null },
      userAgent: { type: String, default: null },
      geo: { type: String, default: null }
    },
    permissionsSnapshot: { type: [String], default: [] },
    ingestionBatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'IngestionBatch',
      default: null
    },
    isSynthetic: { type: Boolean, default: true },
    raw: { type: mongoose.Schema.Types.Mixed, required: true, immutable: true }
  },
  {
    timestamps: false,
    versionKey: false
  }
);

// Idempotency key: re-importing the same source + eventId never duplicates events
eventSchema.index({ source: 1, eventId: 1 }, { unique: true });
eventSchema.index({ 'actor.identityId': 1, occurredAt: -1 });
eventSchema.index({ sessionId: 1, occurredAt: 1 });
eventSchema.index({ 'resource.resourceId': 1, occurredAt: -1 });

enforceAppendOnly(eventSchema, 'Event');

export const Event = mongoose.model('Event', eventSchema);
