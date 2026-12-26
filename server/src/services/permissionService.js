import { Event, Identity, PermissionChange } from '../models/index.js';

export async function listPermissionChanges({
  targetIdentityId,
  actorIdentityId,
  changeType,
  isEscalation,
  limit = 100
} = {}) {
  const filter = {};
  if (targetIdentityId) filter.targetIdentityId = targetIdentityId;
  if (actorIdentityId) filter.actorIdentityId = actorIdentityId;
  if (changeType) filter.changeType = changeType;
  if (typeof isEscalation === 'boolean') filter.isEscalation = isEscalation;

  const changes = await PermissionChange.find(filter)
    .sort({ occurredAt: -1 })
    .limit(limit)
    .lean();

  const ids = [
    ...new Set(
      changes.flatMap((c) => [c.actorIdentityId, c.targetIdentityId]).filter(Boolean)
    )
  ];
  const identities = await Identity.find({ identityId: { $in: ids } })
    .select('identityId principal displayName type')
    .lean();
  const idMap = new Map(identities.map((i) => [i.identityId, i]));

  return changes.map((c) => ({
    ...c,
    actor: idMap.get(c.actorIdentityId) ?? null,
    target: idMap.get(c.targetIdentityId) ?? null
  }));
}

export async function getIdentityPermissionHistory(identityId) {
  const identity = await Identity.findOne({ identityId }).lean();
  if (!identity) return null;

  const history = await PermissionChange.find({ targetIdentityId: identityId })
    .sort({ occurredAt: 1 })
    .lean();

  // Compute current effective permissions from baseline + immutable history
  // without ever mutating PermissionChange records.
  const effectiveSet = new Set(identity.baselineRoles ?? []);
  for (const h of history) {
    if (h.changeType === 'grant' || h.changeType === 'role_attach') {
      effectiveSet.add(h.permission);
    } else if (h.changeType === 'revoke' || h.changeType === 'role_detach') {
      effectiveSet.delete(h.permission);
    }
  }

  return {
    recordKind: 'observed_permission_history',
    identity,
    baselineRoles: identity.baselineRoles ?? [],
    effectivePermissions: [...effectiveSet],
    changeCount: history.length,
    escalationCount: history.filter((h) => h.isEscalation).length,
    history
  };
}

export async function getEscalations({ windowMinutes = 60 } = {}) {
  const escalations = await PermissionChange.find({ isEscalation: true })
    .sort({ occurredAt: -1 })
    .lean();

  const windowMs = windowMinutes * 60 * 1000;
  const enriched = [];

  for (const esc of escalations) {
    const windowEnd = new Date(esc.occurredAt.getTime() + windowMs);
    const subsequentSensitiveEvents = await Event.find({
      'actor.identityId': esc.targetIdentityId,
      occurredAt: { $gte: esc.occurredAt, $lte: windowEnd },
      'resource.sensitivity': { $in: ['high', 'critical'] }
    })
      .sort({ occurredAt: 1 })
      .lean();

    enriched.push({
      ...esc,
      windowMinutes,
      subsequentSensitiveEventCount: subsequentSensitiveEvents.length,
      subsequentSensitiveEvents
    });
  }

  return enriched;
}
