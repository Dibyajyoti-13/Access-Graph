import { Event, Finding, Identity, PermissionChange, Resource, Session } from '../models/index.js';

/**
 * Builds an interactive node-link graph connecting identities, sessions,
 * resources, permission changes, and inferred findings.
 */
export async function buildAccessGraph({ identityId } = {}) {
  const eventFilter = identityId ? { 'actor.identityId': identityId } : {};

  const [identities, resources, sessions, events, permChanges, findings] = await Promise.all([
    Identity.find().lean(),
    Resource.find().lean(),
    Session.find(identityId ? { identityId } : {}).lean(),
    Event.find(eventFilter).sort({ occurredAt: 1 }).lean(),
    PermissionChange.find(
      identityId
        ? { $or: [{ actorIdentityId: identityId }, { targetIdentityId: identityId }] }
        : {}
    ).lean(),
    Finding.find(identityId ? { actorIdentityId: identityId } : {}).lean()
  ]);

  const nodes = new Map();
  const edges = new Map();

  function addNode(id, node) {
    if (!nodes.has(id)) nodes.set(id, { id, ...node });
  }

  function addEdge(source, target, label, kind = 'observed', meta = {}) {
    const id = `${source}->${target}:${label}`;
    if (!edges.has(id)) {
      edges.set(id, { id, source, target, label, kind, ...meta });
    }
  }

  for (const ident of identities) {
    if (identityId && ident.identityId !== identityId) continue;
    addNode(`id:${ident.identityId}`, {
      type: 'identity',
      recordKind: 'observed',
      label: ident.displayName || ident.identityId,
      sublabel: ident.type,
      isPrivileged: ident.isPrivileged,
      data: ident
    });
  }

  for (const s of sessions) {
    addNode(`sess:${s.sessionId}`, {
      type: 'session',
      recordKind: 'observed',
      label: s.sessionId,
      sublabel: s.geo || s.sourceIp || 'session',
      data: s
    });
    addEdge(`id:${s.identityId}`, `sess:${s.sessionId}`, 'authenticated', 'observed');
  }

  const resMap = new Map(resources.map((r) => [r.resourceId, r]));

  for (const e of events) {
    const actorNode = `id:${e.actor.identityId}`;
    if (!nodes.has(actorNode)) {
      addNode(actorNode, {
        type: 'identity',
        recordKind: 'observed',
        label: e.actor.displayName || e.actor.identityId,
        sublabel: e.actor.type
      });
    }

    if (e.resource?.resourceId) {
      const resMeta = resMap.get(e.resource.resourceId) ?? e.resource;
      const resNode = `res:${e.resource.resourceId}`;
      addNode(resNode, {
        type: 'resource',
        recordKind: 'observed',
        label: resMeta.name || e.resource.resourceId,
        sublabel: resMeta.sensitivity,
        sensitivity: resMeta.sensitivity,
        data: resMeta
      });
      const fromNode = e.sessionId ? `sess:${e.sessionId}` : actorNode;
      addEdge(fromNode, resNode, e.action, e.outcome === 'denied' ? 'denied' : 'observed');
    }
  }

  for (const pc of permChanges) {
    const actorNode = `id:${pc.actorIdentityId}`;
    const targetNode = `id:${pc.targetIdentityId}`;
    if (!nodes.has(actorNode)) {
      addNode(actorNode, { type: 'identity', recordKind: 'observed', label: pc.actorIdentityId });
    }
    if (!nodes.has(targetNode)) {
      addNode(targetNode, { type: 'identity', recordKind: 'observed', label: pc.targetIdentityId });
    }
    addEdge(
      actorNode,
      targetNode,
      `${pc.changeType}:${pc.permission}`,
      pc.isEscalation ? 'escalation' : 'observed'
    );
  }

  for (const f of findings) {
    const fNode = `find:${f.findingId}`;
    addNode(fNode, {
      type: 'finding',
      recordKind: 'inferred_finding',
      label: f.ruleId,
      sublabel: f.severity,
      severity: f.severity,
      data: f
    });
    addEdge(`id:${f.actorIdentityId}`, fNode, 'flagged_by', 'inferred');
    for (const rid of f.resourceIds ?? []) {
      const resNode = `res:${rid}`;
      if (nodes.has(resNode)) {
        addEdge(fNode, resNode, 'evidence_target', 'inferred');
      }
    }
  }

  return {
    dataNotice: 'synthetic-only',
    nodes: [...nodes.values()],
    edges: [...edges.values()]
  };
}
