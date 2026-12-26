import { Event, Finding, PermissionChange } from '../models/index.js';

export const DETECTION_RULES = [
  {
    ruleId: 'RULE-001',
    ruleName: 'Privilege Escalation Followed by Sensitive Access',
    severity: 'critical',
    description:
      'Flags when an identity receives an escalated permission/role and accesses a high or critical resource within 60 minutes.'
  },
  {
    ruleId: 'RULE-002',
    ruleName: 'Rapid Multi-Geo Shift with Sensitive Export',
    severity: 'high',
    description:
      'Flags when an identity authenticates from two different geographic locations within 60 minutes and exports high/critical data.'
  },
  {
    ruleId: 'RULE-003',
    ruleName: 'Repeated Denied Attempts Followed by Success on Sensitive Resource',
    severity: 'high',
    description:
      'Flags when an identity records 3 or more denied/failure events on a high/critical resource followed by a success within 15 minutes.'
  }
];

async function upsertFinding(findingData) {
  const existing = await Finding.findOne({ findingId: findingData.findingId }).lean();
  if (existing) {
    return { created: false, finding: existing };
  }
  const created = await Finding.create({
    ...findingData,
    recordKind: 'inferred_finding',
    detectedAt: new Date(),
    isSynthetic: true
  });
  return { created: true, finding: created.toObject() };
}

/**
 * RULE-001: Privilege escalation followed by sensitive resource access within 60 minutes.
 */
async function evaluateRule001(windowMinutes = 60) {
  const escalations = await PermissionChange.find({ isEscalation: true })
    .sort({ occurredAt: 1 })
    .lean();
  const windowMs = windowMinutes * 60 * 1000;
  const results = [];

  for (const esc of escalations) {
    const windowEnd = new Date(esc.occurredAt.getTime() + windowMs);
    const sensitiveEvents = await Event.find({
      'actor.identityId': esc.targetIdentityId,
      occurredAt: { $gte: esc.occurredAt, $lte: windowEnd },
      'resource.sensitivity': { $in: ['high', 'critical'] }
    })
      .sort({ occurredAt: 1 })
      .lean();

    if (sensitiveEvents.length === 0) continue;

    const evidenceEventIds = [
      { source: esc.source, eventId: esc.sourceEventId },
      ...sensitiveEvents.map((e) => ({ source: e.source, eventId: e.eventId }))
    ];
    const resourceIds = [
      ...new Set(sensitiveEvents.map((e) => e.resource?.resourceId).filter(Boolean))
    ];
    const sessionIds = [
      ...new Set(sensitiveEvents.map((e) => e.sessionId).filter(Boolean))
    ];

    results.push({
      findingId: `RULE-001:${esc.source}:${esc.sourceEventId}`,
      ruleId: 'RULE-001',
      ruleName: 'Privilege Escalation Followed by Sensitive Access',
      severity: 'critical',
      confidence: 0.9,
      status: 'open',
      summary: `${esc.targetIdentityId} gained "${esc.permission}" and accessed ${resourceIds.join(', ')} within ${windowMinutes}m`,
      rationale: `Observed escalation (${esc.sourceEventId}) granted "${esc.permission}" to ${esc.targetIdentityId} by ${esc.actorIdentityId}, followed by ${sensitiveEvents.length} high/critical resource event(s).`,
      actorIdentityId: esc.targetIdentityId,
      sessionIds,
      resourceIds,
      evidenceEventIds
    });
  }
  return results;
}

/**
 * RULE-002: Multi-geo authentication within 60 minutes followed by sensitive export.
 */
async function evaluateRule002(windowMinutes = 60) {
  const logins = await Event.find({
    eventType: 'auth_login',
    'network.geo': { $ne: null }
  })
    .sort({ occurredAt: 1 })
    .lean();

  const windowMs = windowMinutes * 60 * 1000;
  const byActor = new Map();
  for (const l of logins) {
    const id = l.actor.identityId;
    if (!byActor.has(id)) byActor.set(id, []);
    byActor.get(id).push(l);
  }

  const results = [];
  for (const [identityId, actorLogins] of byActor.entries()) {
    for (let i = 1; i < actorLogins.length; i++) {
      const prev = actorLogins[i - 1];
      const curr = actorLogins[i];
      const diffMs = curr.occurredAt.getTime() - prev.occurredAt.getTime();
      if (prev.network.geo === curr.network.geo || diffMs > windowMs) continue;

      const exportEvents = await Event.find({
        'actor.identityId': identityId,
        eventType: 'resource_export',
        'resource.sensitivity': { $in: ['high', 'critical'] },
        occurredAt: {
          $gte: curr.occurredAt,
          $lte: new Date(curr.occurredAt.getTime() + windowMs)
        }
      })
        .sort({ occurredAt: 1 })
        .lean();

      if (exportEvents.length === 0) continue;

      const evidenceEventIds = [
        { source: prev.source, eventId: prev.eventId },
        { source: curr.source, eventId: curr.eventId },
        ...exportEvents.map((e) => ({ source: e.source, eventId: e.eventId }))
      ];
      const resourceIds = [
        ...new Set(exportEvents.map((e) => e.resource?.resourceId).filter(Boolean))
      ];
      const sessionIds = [
        ...new Set([prev.sessionId, curr.sessionId, ...exportEvents.map((e) => e.sessionId)].filter(Boolean))
      ];
      const mins = Math.max(1, Math.round(diffMs / 60000));

      results.push({
        findingId: `RULE-002:${prev.eventId}:${curr.eventId}`,
        ruleId: 'RULE-002',
        ruleName: 'Rapid Multi-Geo Shift with Sensitive Export',
        severity: 'high',
        confidence: 0.85,
        status: 'open',
        summary: `${identityId} shifted geo (${prev.network.geo} -> ${curr.network.geo}) in ${mins}m and exported ${resourceIds.join(', ')}`,
        rationale: `Observed logins from ${prev.network.geo} (${prev.network.ip}) and ${curr.network.geo} (${curr.network.ip}) within ${mins} minute(s), followed by ${exportEvents.length} sensitive export event(s).`,
        actorIdentityId: identityId,
        sessionIds,
        resourceIds,
        evidenceEventIds
      });
    }
  }
  return results;
}

/**
 * RULE-003: 3+ denied/failure attempts followed by a success on the same sensitive resource within 15m.
 */
async function evaluateRule003(windowMinutes = 15, minFailures = 3) {
  const events = await Event.find({
    'resource.sensitivity': { $in: ['high', 'critical'] },
    outcome: { $in: ['denied', 'failure', 'success'] }
  })
    .sort({ occurredAt: 1 })
    .lean();

  const windowMs = windowMinutes * 60 * 1000;
  const groups = new Map();
  for (const e of events) {
    if (!e.resource?.resourceId) continue;
    const key = `${e.actor.identityId}::${e.resource.resourceId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }

  const results = [];
  for (const [key, evs] of groups.entries()) {
    const [identityId, resourceId] = key.split('::');
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (e.outcome !== 'success') continue;

      const windowStart = e.occurredAt.getTime() - windowMs;
      const priorFailures = evs
        .slice(0, i)
        .filter(
          (p) =>
            (p.outcome === 'denied' || p.outcome === 'failure') &&
            p.occurredAt.getTime() >= windowStart
        );

      if (priorFailures.length >= minFailures) {
        const evidenceEventIds = [
          ...priorFailures.map((p) => ({ source: p.source, eventId: p.eventId })),
          { source: e.source, eventId: e.eventId }
        ];
        const sessionIds = [
          ...new Set([...priorFailures, e].map((x) => x.sessionId).filter(Boolean))
        ];

        results.push({
          findingId: `RULE-003:${e.source}:${e.eventId}`,
          ruleId: 'RULE-003',
          ruleName: 'Repeated Denied Attempts Followed by Success on Sensitive Resource',
          severity: 'high',
          confidence: 0.8,
          status: 'open',
          summary: `${identityId} had ${priorFailures.length} denied/failed attempts before succeeding on ${resourceId}`,
          rationale: `Within ${windowMinutes} minutes before ${e.eventId} (success), ${priorFailures.length} denied/failure attempt(s) were observed against critical/high resource ${resourceId}.`,
          actorIdentityId: identityId,
          sessionIds,
          resourceIds: [resourceId],
          evidenceEventIds
        });
      }
    }
  }
  return results;
}

export async function runDetectionRules() {
  const candidates = [
    ...(await evaluateRule001(60)),
    ...(await evaluateRule002(60)),
    ...(await evaluateRule003(15, 3))
  ];

  let createdCount = 0;
  let existingCount = 0;
  const findings = [];

  for (const c of candidates) {
    const res = await upsertFinding(c);
    if (res.created) createdCount++;
    else existingCount++;
    findings.push(res.finding);
  }

  return {
    recordKind: 'inferred_finding',
    rulesEvaluated: DETECTION_RULES.length,
    totalMatched: candidates.length,
    createdCount,
    existingCount,
    findings
  };
}

export async function listFindings({ ruleId, severity, status, actorIdentityId } = {}) {
  const filter = {};
  if (ruleId) filter.ruleId = ruleId;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (actorIdentityId) filter.actorIdentityId = actorIdentityId;

  return Finding.find(filter).sort({ detectedAt: -1 }).lean();
}

export async function updateFindingStatus(findingId, status) {
  return Finding.findOneAndUpdate(
    { findingId },
    { $set: { status } },
    { new: true }
  ).lean();
}
