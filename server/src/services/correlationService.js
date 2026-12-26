import { Event, Identity, PermissionChange, Session } from '../models/index.js';

export async function listIdentities({ type, isPrivileged, search } = {}) {
  const filter = {};
  if (type) filter.type = type;
  if (typeof isPrivileged === 'boolean') filter.isPrivileged = isPrivileged;
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ identityId: rx }, { principal: rx }, { displayName: rx }];
  }

  const [identities, eventStats, sessionStats] = await Promise.all([
    Identity.find(filter).sort({ displayName: 1 }).lean(),
    Event.aggregate([
      {
        $group: {
          _id: '$actor.identityId',
          eventCount: { $sum: 1 },
          uniqueIps: { $addToSet: '$network.ip' },
          uniqueResources: { $addToSet: '$resource.resourceId' },
          sensitiveEventCount: {
            $sum: {
              $cond: [{ $in: ['$resource.sensitivity', ['high', 'critical']] }, 1, 0]
            }
          }
        }
      }
    ]),
    Session.aggregate([
      {
        $group: {
          _id: '$identityId',
          sessionCount: { $sum: 1 }
        }
      }
    ])
  ]);

  const evMap = new Map(eventStats.map((s) => [s._id, s]));
  const sessMap = new Map(sessionStats.map((s) => [s._id, s.sessionCount]));

  return identities.map((id) => {
    const ev = evMap.get(id.identityId);
    const ips = (ev?.uniqueIps ?? []).filter(Boolean);
    const resources = (ev?.uniqueResources ?? []).filter(Boolean);
    return {
      ...id,
      stats: {
        eventCount: ev?.eventCount ?? 0,
        sessionCount: sessMap.get(id.identityId) ?? 0,
        uniqueIpCount: ips.length,
        uniqueResourceCount: resources.length,
        sensitiveEventCount: ev?.sensitiveEventCount ?? 0
      }
    };
  });
}

export async function getIdentityDetail(identityId) {
  const identity = await Identity.findOne({ identityId }).lean();
  if (!identity) return null;

  const [sessions, events, permChangeCount] = await Promise.all([
    Session.find({ identityId }).sort({ startedAt: -1 }).lean(),
    Event.find({ 'actor.identityId': identityId }).sort({ occurredAt: -1 }).limit(100).lean(),
    PermissionChange.countDocuments({
      $or: [{ targetIdentityId: identityId }, { actorIdentityId: identityId }]
    })
  ]);

  const uniqueIps = [...new Set(events.map((e) => e.network?.ip).filter(Boolean))];
  const uniqueGeos = [...new Set(events.map((e) => e.network?.geo).filter(Boolean))];
  const resourcesAccessed = [
    ...new Map(
      events
        .filter((e) => e.resource?.resourceId)
        .map((e) => [e.resource.resourceId, e.resource])
    ).values()
  ];

  return {
    recordKind: 'observed_event_summary',
    identity,
    sessions,
    events,
    summary: {
      eventCount: events.length,
      sessionCount: sessions.length,
      permissionChangeCount: permChangeCount,
      uniqueIps,
      uniqueGeos,
      resourcesAccessed
    }
  };
}

export async function listSessions({ identityId, ip, geo, limit = 50 } = {}) {
  const filter = {};
  if (identityId) filter.identityId = identityId;
  if (ip) filter.sourceIp = ip;
  if (geo) filter.geo = geo;

  const sessions = await Session.find(filter)
    .sort({ startedAt: -1 })
    .limit(limit)
    .lean();

  const idSet = [...new Set(sessions.map((s) => s.identityId))];
  const identities = await Identity.find({ identityId: { $in: idSet } })
    .select('identityId principal displayName type isPrivileged')
    .lean();
  const idMap = new Map(identities.map((i) => [i.identityId, i]));

  return sessions.map((s) => ({
    ...s,
    identity: idMap.get(s.identityId) ?? null
  }));
}

export async function getSessionDetail(sessionId) {
  const session = await Session.findOne({ sessionId }).lean();
  if (!session) return null;

  const [identity, events] = await Promise.all([
    Identity.findOne({ identityId: session.identityId }).lean(),
    Event.find({ sessionId }).sort({ occurredAt: 1 }).lean()
  ]);

  const resourcesTouched = [
    ...new Map(
      events
        .filter((e) => e.resource?.resourceId)
        .map((e) => [e.resource.resourceId, e.resource])
    ).values()
  ];

  const eventIds = events.map((e) => e.eventId);
  const permissionChanges = await PermissionChange.find({
    sourceEventId: { $in: eventIds }
  })
    .sort({ occurredAt: 1 })
    .lean();

  return {
    recordKind: 'observed_event_summary',
    session,
    identity,
    events,
    resourcesTouched,
    permissionChanges
  };
}

export async function getActivityTimeline({
  identityId,
  sessionId,
  resourceId,
  eventType,
  outcome,
  from,
  to,
  limit = 100
} = {}) {
  const filter = {};
  if (identityId) filter['actor.identityId'] = identityId;
  if (sessionId) filter.sessionId = sessionId;
  if (resourceId) filter['resource.resourceId'] = resourceId;
  if (eventType) filter.eventType = eventType;
  if (outcome) filter.outcome = outcome;
  if (from || to) {
    filter.occurredAt = {};
    if (from) filter.occurredAt.$gte = new Date(from);
    if (to) filter.occurredAt.$lte = new Date(to);
  }

  const events = await Event.find(filter)
    .sort({ occurredAt: 1 })
    .limit(limit)
    .lean();

  // Simple bucket counts by outcome and eventType for summary UI/charts
  const byOutcome = {};
  const byEventType = {};
  for (const e of events) {
    byOutcome[e.outcome] = (byOutcome[e.outcome] ?? 0) + 1;
    byEventType[e.eventType] = (byEventType[e.eventType] ?? 0) + 1;
  }

  return {
    recordKind: 'observed_event',
    count: events.length,
    summary: { byOutcome, byEventType },
    events
  };
}
