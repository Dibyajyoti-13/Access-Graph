import { z } from 'zod';
import { EVENT_TYPES } from '../models/Event.js';

const SENSITIVITY_VALUES = ['low', 'medium', 'high', 'critical'];
const RESOURCE_TYPES = [
  'bucket',
  'database',
  'secret',
  'api',
  'repo',
  'iam_policy',
  'vm',
  'other'
];
const ACTOR_TYPES = ['user', 'service_account', 'role'];
const OUTCOMES = ['success', 'failure', 'denied', 'unknown'];

function toStringArray(val) {
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === 'string' && val.trim() !== '') {
    return val
      .split(/[;|]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Accepts either nested JSON objects or flat CSV row objects.
 */
export const incomingEventSchema = z.object({
  eventId: z.string().trim().min(1, 'eventId is required'),
  occurredAt: z.string().trim().refine((s) => !Number.isNaN(Date.parse(s)), {
    message: 'occurredAt must be a valid ISO timestamp'
  }),
  eventType: z.enum(EVENT_TYPES).default('other'),
  action: z.string().trim().min(1, 'action is required'),
  outcome: z.enum(OUTCOMES).default('unknown'),
  actorIdentityId: z.string().trim().min(1).optional(),
  actorPrincipal: z.string().trim().min(1).optional(),
  actorDisplayName: z.string().trim().optional(),
  actorType: z.enum(ACTOR_TYPES).optional(),
  actor: z
    .object({
      identityId: z.string().trim().min(1),
      principal: z.string().trim().min(1),
      displayName: z.string().trim().optional(),
      type: z.enum(ACTOR_TYPES).optional()
    })
    .optional(),
  targetIdentityId: z.string().trim().nullable().optional(),
  sessionId: z.string().trim().nullable().optional(),
  resourceId: z.string().trim().nullable().optional(),
  resourceName: z.string().trim().nullable().optional(),
  resourceType: z.enum(RESOURCE_TYPES).optional(),
  resourceSensitivity: z.enum(SENSITIVITY_VALUES).optional(),
  resource: z
    .object({
      resourceId: z.string().trim().nullable().optional(),
      name: z.string().trim().nullable().optional(),
      type: z.enum(RESOURCE_TYPES).optional(),
      sensitivity: z.enum(SENSITIVITY_VALUES).optional()
    })
    .optional(),
  sourceIp: z.string().trim().nullable().optional(),
  userAgent: z.string().trim().nullable().optional(),
  geo: z.string().trim().nullable().optional(),
  network: z
    .object({
      ip: z.string().trim().nullable().optional(),
      userAgent: z.string().trim().nullable().optional(),
      geo: z.string().trim().nullable().optional()
    })
    .optional(),
  permissionsSnapshot: z.union([z.array(z.string()), z.string()]).optional(),
  permissionChange: z
    .object({
      changeType: z.enum(['grant', 'revoke', 'role_attach', 'role_detach', 'policy_modify']),
      permission: z.string().trim().min(1),
      previousState: z.array(z.string()).optional(),
      newState: z.array(z.string()).optional(),
      isEscalation: z.boolean().optional(),
      reason: z.string().nullable().optional()
    })
    .optional(),
  permission: z.string().trim().optional(),
  changeType: z
    .enum(['grant', 'revoke', 'role_attach', 'role_detach', 'policy_modify'])
    .optional(),
  isEscalation: z.union([z.boolean(), z.string()]).optional(),
  authMethod: z
    .enum(['sso', 'mfa', 'api_key', 'assume_role', 'password', 'unknown'])
    .optional()
});

function stripEmptyStrings(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
  const cleaned = {};
  for (const [k, v] of Object.entries(obj)) {
    cleaned[k] = v === '' ? undefined : v;
  }
  return cleaned;
}

export function normalizeIncomingEvent(rawRecord, { source, isSynthetic, batchId }) {
  const parsed = incomingEventSchema.safeParse(stripEmptyStrings(rawRecord));
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.') || 'row'}: ${i.message}`)
      .join('; ');
    return { ok: false, error: message };
  }

  const d = parsed.data;
  const actorIdentityId = d.actor?.identityId ?? d.actorIdentityId;
  const actorPrincipal = d.actor?.principal ?? d.actorPrincipal ?? actorIdentityId;

  if (!actorIdentityId) {
    return { ok: false, error: 'actor.identityId or actorIdentityId is required' };
  }

  const resourceId = d.resource?.resourceId ?? d.resourceId ?? null;
  const resourceName = d.resource?.name ?? d.resourceName ?? resourceId;
  const resourceType = d.resource?.type ?? d.resourceType ?? 'other';
  const resourceSensitivity = d.resource?.sensitivity ?? d.resourceSensitivity ?? 'low';

  const ip = d.network?.ip ?? d.sourceIp ?? null;
  const userAgent = d.network?.userAgent ?? d.userAgent ?? null;
  const geo = d.network?.geo ?? d.geo ?? null;

  const eventDoc = {
    recordKind: 'observed_event',
    source,
    eventId: d.eventId,
    occurredAt: new Date(d.occurredAt),
    ingestedAt: new Date(),
    eventType: d.eventType,
    action: d.action,
    outcome: d.outcome,
    actor: {
      identityId: actorIdentityId,
      principal: actorPrincipal,
      displayName: d.actor?.displayName ?? d.actorDisplayName ?? null,
      type: d.actor?.type ?? d.actorType ?? 'user'
    },
    targetIdentityId: d.targetIdentityId || null,
    sessionId: d.sessionId || null,
    resource: {
      resourceId: resourceId || null,
      name: resourceName || null,
      type: resourceType,
      sensitivity: resourceSensitivity
    },
    network: {
      ip: ip || null,
      userAgent: userAgent || null,
      geo: geo || null
    },
    permissionsSnapshot: toStringArray(d.permissionsSnapshot),
    ingestionBatchId: batchId ?? null,
    isSynthetic,
    raw: rawRecord
  };

  let permissionChange = null;
  if (d.permissionChange) {
    permissionChange = d.permissionChange;
  } else if (
    d.permission &&
    d.changeType &&
    ['permission_grant', 'permission_revoke', 'role_change'].includes(d.eventType)
  ) {
    permissionChange = {
      changeType: d.changeType,
      permission: d.permission,
      previousState: [],
      newState: eventDoc.permissionsSnapshot,
      isEscalation:
        typeof d.isEscalation === 'boolean'
          ? d.isEscalation
          : String(d.isEscalation).toLowerCase() === 'true',
      reason: null
    };
  }

  return {
    ok: true,
    event: eventDoc,
    authMethod: d.authMethod ?? 'unknown',
    permissionChange
  };
}
