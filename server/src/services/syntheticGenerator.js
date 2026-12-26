/**
 * Deterministic synthetic dataset generator for AccessGraph.
 * ALL DATA IS 100% SYNTHETIC and clearly labeled with isSynthetic: true.
 */
export function generateSyntheticDataset() {
  const identities = [
    {
      identityId: 'usr-alice',
      principal: 'alice.chen@example.local',
      displayName: 'Alice Chen',
      type: 'user',
      department: 'Platform Engineering',
      status: 'active',
      baselineRoles: ['role:engineer', 'role:repo-write'],
      isPrivileged: false,
      isSynthetic: true
    },
    {
      identityId: 'usr-bob',
      principal: 'bob.patel@example.local',
      displayName: 'Bob Patel',
      type: 'user',
      department: 'SRE',
      status: 'active',
      baselineRoles: ['role:sre', 'role:iam-approver'],
      isPrivileged: true,
      isSynthetic: true
    },
    {
      identityId: 'usr-carol',
      principal: 'carol.nguyen@example.local',
      displayName: 'Carol Nguyen',
      type: 'user',
      department: 'Finance',
      status: 'active',
      baselineRoles: ['role:finance-analyst'],
      isPrivileged: false,
      isSynthetic: true
    },
    {
      identityId: 'usr-dave',
      principal: 'dave.contractor@example.local',
      displayName: 'Dave Brooks (Contractor)',
      type: 'user',
      department: 'External Vendor',
      status: 'active',
      baselineRoles: ['role:readonly-docs'],
      isPrivileged: false,
      isSynthetic: true
    },
    {
      identityId: 'svc-ci-deploy',
      principal: 'arn:aws:iam::000000000000:user/svc-ci-deploy',
      displayName: 'CI Deploy Service',
      type: 'service_account',
      department: 'Platform Engineering',
      status: 'active',
      baselineRoles: ['role:ci-deployer'],
      isPrivileged: true,
      isSynthetic: true
    }
  ];

  const resources = [
    {
      resourceId: 'res-prod-payroll-db',
      name: 'prod-payroll-postgres',
      type: 'database',
      sensitivity: 'critical',
      owner: 'finance-ops',
      region: 'ap-south-1',
      tags: ['pii', 'payroll', 'prod'],
      isSynthetic: true
    },
    {
      resourceId: 'res-secrets-vault',
      name: 'prod-secrets-vault',
      type: 'secret',
      sensitivity: 'critical',
      owner: 'platform-sec',
      region: 'ap-south-1',
      tags: ['credentials', 'kms', 'prod'],
      isSynthetic: true
    },
    {
      resourceId: 'res-customer-exports-bucket',
      name: 'customer-exports-s3',
      type: 'bucket',
      sensitivity: 'high',
      owner: 'finance-ops',
      region: 'ap-south-1',
      tags: ['exports', 'pii'],
      isSynthetic: true
    },
    {
      resourceId: 'res-iam-prod-admin-policy',
      name: 'iam-policy/prod-admin',
      type: 'iam_policy',
      sensitivity: 'critical',
      owner: 'platform-sec',
      region: 'global',
      tags: ['iam', 'privileged'],
      isSynthetic: true
    },
    {
      resourceId: 'res-analytics-warehouse',
      name: 'analytics-dw',
      type: 'database',
      sensitivity: 'medium',
      owner: 'data-team',
      region: 'ap-south-1',
      tags: ['analytics'],
      isSynthetic: true
    },
    {
      resourceId: 'res-docs-repo',
      name: 'engineering-docs',
      type: 'repo',
      sensitivity: 'low',
      owner: 'platform-eng',
      region: 'global',
      tags: ['docs', 'internal'],
      isSynthetic: true
    }
  ];

  const idMap = Object.fromEntries(identities.map((i) => [i.identityId, i]));
  const resMap = Object.fromEntries(resources.map((r) => [r.resourceId, r]));

  function ev({
    id,
    ts,
    eventType,
    action,
    outcome = 'success',
    actorId,
    targetIdentityId = null,
    sessionId = null,
    resourceId = null,
    ip = '10.0.1.10',
    geo = 'IN-KA',
    userAgent = 'Mozilla/5.0 (AccessGraph Synthetic)',
    authMethod = 'sso',
    permissionsSnapshot = [],
    permissionChange = undefined
  }) {
    const actor = idMap[actorId];
    const res = resourceId ? resMap[resourceId] : null;
    return {
      eventId: id,
      occurredAt: ts,
      eventType,
      action,
      outcome,
      actor: {
        identityId: actor.identityId,
        principal: actor.principal,
        displayName: actor.displayName,
        type: actor.type
      },
      targetIdentityId,
      sessionId,
      resource: res
        ? {
            resourceId: res.resourceId,
            name: res.name,
            type: res.type,
            sensitivity: res.sensitivity
          }
        : undefined,
      network: { ip, geo, userAgent },
      authMethod,
      permissionsSnapshot,
      ...(permissionChange ? { permissionChange } : {})
    };
  }

  const events = [
    // Normal engineering session — Alice
    ev({
      id: 'syn-evt-001',
      ts: '2026-12-24T04:15:00.000Z',
      eventType: 'auth_login',
      action: 'sso:Login',
      actorId: 'usr-alice',
      sessionId: 'sess-alice-01',
      ip: '10.10.1.12',
      geo: 'IN-KA',
      authMethod: 'mfa',
      permissionsSnapshot: ['role:engineer', 'role:repo-write']
    }),
    ev({
      id: 'syn-evt-002',
      ts: '2026-12-24T04:20:00.000Z',
      eventType: 'resource_read',
      action: 'repo:Pull',
      actorId: 'usr-alice',
      sessionId: 'sess-alice-01',
      resourceId: 'res-docs-repo',
      ip: '10.10.1.12',
      geo: 'IN-KA',
      permissionsSnapshot: ['role:engineer', 'role:repo-write']
    }),
    ev({
      id: 'syn-evt-003',
      ts: '2026-12-24T05:00:00.000Z',
      eventType: 'resource_write',
      action: 'repo:Push',
      actorId: 'usr-alice',
      sessionId: 'sess-alice-01',
      resourceId: 'res-docs-repo',
      ip: '10.10.1.12',
      geo: 'IN-KA',
      permissionsSnapshot: ['role:engineer', 'role:repo-write']
    }),
    ev({
      id: 'syn-evt-004',
      ts: '2026-12-24T06:10:00.000Z',
      eventType: 'auth_logout',
      action: 'sso:Logout',
      actorId: 'usr-alice',
      sessionId: 'sess-alice-01',
      ip: '10.10.1.12',
      geo: 'IN-KA'
    }),

    // Normal SRE session — Bob
    ev({
      id: 'syn-evt-005',
      ts: '2026-12-24T08:00:00.000Z',
      eventType: 'auth_login',
      action: 'sso:Login',
      actorId: 'usr-bob',
      sessionId: 'sess-bob-01',
      ip: '10.10.2.20',
      geo: 'IN-KA',
      authMethod: 'mfa',
      permissionsSnapshot: ['role:sre', 'role:iam-approver']
    }),
    ev({
      id: 'syn-evt-006',
      ts: '2026-12-24T08:12:00.000Z',
      eventType: 'resource_read',
      action: 'db:QueryMetrics',
      actorId: 'usr-bob',
      sessionId: 'sess-bob-01',
      resourceId: 'res-analytics-warehouse',
      ip: '10.10.2.20',
      geo: 'IN-KA'
    }),

    // STORYLINE 1: Privilege escalation -> critical resource access (Dave)
    ev({
      id: 'syn-evt-007',
      ts: '2026-12-24T17:30:00.000Z',
      eventType: 'auth_login',
      action: 'sso:Login',
      actorId: 'usr-dave',
      sessionId: 'sess-dave-01',
      ip: '198.51.100.44',
      geo: 'DE-BE',
      authMethod: 'password',
      permissionsSnapshot: ['role:readonly-docs']
    }),
    ev({
      id: 'syn-evt-008',
      ts: '2026-12-24T17:34:00.000Z',
      eventType: 'permission_grant',
      action: 'iam:AttachRolePolicy',
      actorId: 'usr-bob',
      targetIdentityId: 'usr-dave',
      sessionId: 'sess-bob-01',
      resourceId: 'res-iam-prod-admin-policy',
      ip: '10.10.2.20',
      geo: 'IN-KA',
      permissionsSnapshot: ['role:sre', 'role:iam-approver'],
      permissionChange: {
        changeType: 'role_attach',
        permission: 'role:prod-admin',
        previousState: ['role:readonly-docs'],
        newState: ['role:readonly-docs', 'role:prod-admin'],
        isEscalation: true,
        reason: 'Emergency ticket not found (synthetic scenario)'
      }
    }),
    ev({
      id: 'syn-evt-009',
      ts: '2026-12-24T17:38:00.000Z',
      eventType: 'role_assume',
      action: 'sts:AssumeRole',
      actorId: 'usr-dave',
      sessionId: 'sess-dave-01',
      resourceId: 'res-iam-prod-admin-policy',
      ip: '198.51.100.44',
      geo: 'DE-BE',
      authMethod: 'assume_role',
      permissionsSnapshot: ['role:readonly-docs', 'role:prod-admin']
    }),
    ev({
      id: 'syn-evt-010',
      ts: '2026-12-24T17:41:00.000Z',
      eventType: 'resource_read',
      action: 'db:SelectPayroll',
      actorId: 'usr-dave',
      sessionId: 'sess-dave-01',
      resourceId: 'res-prod-payroll-db',
      ip: '198.51.100.44',
      geo: 'DE-BE',
      permissionsSnapshot: ['role:readonly-docs', 'role:prod-admin']
    }),
    ev({
      id: 'syn-evt-011',
      ts: '2026-12-24T17:44:00.000Z',
      eventType: 'resource_export',
      action: 'db:ExportCSV',
      actorId: 'usr-dave',
      sessionId: 'sess-dave-01',
      resourceId: 'res-prod-payroll-db',
      ip: '198.51.100.44',
      geo: 'DE-BE',
      permissionsSnapshot: ['role:readonly-docs', 'role:prod-admin']
    }),
    ev({
      id: 'syn-evt-012',
      ts: '2026-12-24T17:58:00.000Z',
      eventType: 'permission_revoke',
      action: 'iam:DetachRolePolicy',
      actorId: 'usr-bob',
      targetIdentityId: 'usr-dave',
      sessionId: 'sess-bob-01',
      resourceId: 'res-iam-prod-admin-policy',
      ip: '10.10.2.20',
      geo: 'IN-KA',
      permissionsSnapshot: ['role:sre', 'role:iam-approver'],
      permissionChange: {
        changeType: 'role_detach',
        permission: 'role:prod-admin',
        previousState: ['role:readonly-docs', 'role:prod-admin'],
        newState: ['role:readonly-docs'],
        isEscalation: false,
        reason: 'Temporary access cleanup'
      }
    }),

    // STORYLINE 2: Multi-geo / IP shift + sensitive export (Carol)
    ev({
      id: 'syn-evt-013',
      ts: '2026-12-25T05:00:00.000Z',
      eventType: 'auth_login',
      action: 'sso:Login',
      actorId: 'usr-carol',
      sessionId: 'sess-carol-01',
      ip: '10.10.3.15',
      geo: 'IN-MH',
      authMethod: 'mfa',
      permissionsSnapshot: ['role:finance-analyst']
    }),
    ev({
      id: 'syn-evt-014',
      ts: '2026-12-25T05:10:00.000Z',
      eventType: 'resource_read',
      action: 's3:ListObjects',
      actorId: 'usr-carol',
      sessionId: 'sess-carol-01',
      resourceId: 'res-customer-exports-bucket',
      ip: '10.10.3.15',
      geo: 'IN-MH'
    }),
    ev({
      id: 'syn-evt-015',
      ts: '2026-12-25T05:22:00.000Z',
      eventType: 'auth_login',
      action: 'sso:Login',
      actorId: 'usr-carol',
      sessionId: 'sess-carol-02',
      ip: '203.0.113.88',
      geo: 'US-VA',
      authMethod: 'password',
      permissionsSnapshot: ['role:finance-analyst']
    }),
    ev({
      id: 'syn-evt-016',
      ts: '2026-12-25T05:25:00.000Z',
      eventType: 'resource_export',
      action: 's3:GetObjectBulk',
      actorId: 'usr-carol',
      sessionId: 'sess-carol-02',
      resourceId: 'res-customer-exports-bucket',
      ip: '203.0.113.88',
      geo: 'US-VA',
      permissionsSnapshot: ['role:finance-analyst']
    }),

    // STORYLINE 3: Repeated denied attempts followed by success on secrets vault (svc-ci-deploy)
    ev({
      id: 'syn-evt-017',
      ts: '2026-12-25T21:10:00.000Z',
      eventType: 'resource_read',
      action: 'secrets:GetSecretValue',
      outcome: 'denied',
      actorId: 'svc-ci-deploy',
      sessionId: 'sess-ci-01',
      resourceId: 'res-secrets-vault',
      ip: '10.20.4.5',
      geo: 'IN-KA',
      authMethod: 'api_key'
    }),
    ev({
      id: 'syn-evt-018',
      ts: '2026-12-25T21:11:00.000Z',
      eventType: 'resource_read',
      action: 'secrets:GetSecretValue',
      outcome: 'denied',
      actorId: 'svc-ci-deploy',
      sessionId: 'sess-ci-01',
      resourceId: 'res-secrets-vault',
      ip: '10.20.4.5',
      geo: 'IN-KA',
      authMethod: 'api_key'
    }),
    ev({
      id: 'syn-evt-019',
      ts: '2026-12-25T21:12:00.000Z',
      eventType: 'resource_read',
      action: 'secrets:GetSecretValue',
      outcome: 'denied',
      actorId: 'svc-ci-deploy',
      sessionId: 'sess-ci-01',
      resourceId: 'res-secrets-vault',
      ip: '10.20.4.5',
      geo: 'IN-KA',
      authMethod: 'api_key'
    }),
    ev({
      id: 'syn-evt-020',
      ts: '2026-12-25T21:14:00.000Z',
      eventType: 'resource_read',
      action: 'secrets:GetSecretValue',
      outcome: 'success',
      actorId: 'svc-ci-deploy',
      sessionId: 'sess-ci-01',
      resourceId: 'res-secrets-vault',
      ip: '10.20.4.5',
      geo: 'IN-KA',
      authMethod: 'api_key'
    })
  ];

  return { identities, resources, events };
}
