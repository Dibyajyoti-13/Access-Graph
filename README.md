# AccessGraph

Access intelligence and forensics platform for investigating who accessed sensitive resources, with which permissions, what they did, and how identities, sessions, and resources connect.

> **Synthetic data notice:** All seeded identities, resources, sessions, events, and findings in this repository are 100% synthetic (`isSynthetic: true`).

## Stack
- **Backend:** Node.js (Active LTS), Express 5, Mongoose, MongoDB, Zod
- **Frontend:** React 19 (Vite), Tailwind CSS v4, React Flow (`@xyflow/react`), Recharts
- **Testing:** Vitest, Supertest

## Architecture
- Separate `client/` and `server/` directories. Server layers: `routes/`, `services/`, `models/`.
- **Append-only events:** Every `Event` preserves the raw payload, normalized fields, `source`, `occurredAt`, and `ingestedAt`, with a unique compound index on `{ source, eventId }` so re-importing never duplicates events.
- **Immutable permission history:** `PermissionChange` records are never overwritten; effective permissions are computed by replaying history over `baselineRoles`.
- **Facts vs. suspicion:** Observed events (`recordKind: "observed_event"`) and inferred detection findings (`recordKind: "inferred_finding"`) live in separate collections and are styled distinctly across the API and UI.

## Quick Start
```bash
# 1. Install dependencies
npm --prefix server install
npm --prefix client install

# 2. Configure environment (optional; defaults to local MongoDB)
cp .env.example .env

# 3. Seed synthetic dataset (idempotent)
npm run seed

# 4. Run API tests
npm test

# 5. Start API (terminal 1) and UI (terminal 2)
npm run dev:server
npm run dev:client
```

Open `http://localhost:5173`. Click **Run Detection Rules** on the Overview or Findings tab to evaluate all 3 explainable rules (`RULE-001`, `RULE-002`, `RULE-003`).

## Key API Endpoints
- `GET /api/health`
- `POST /api/ingest/json`, `POST /api/ingest/csv`, `POST /api/ingest/seed`, `GET /api/ingest/batches`
- `GET /api/events`
- `GET /api/identities`, `GET /api/identities/:identityId`
- `GET /api/sessions`, `GET /api/sessions/:sessionId`
- `GET /api/timeline`
- `GET /api/permissions/history`, `GET /api/permissions/identities/:identityId`, `GET /api/permissions/escalations`
- `GET /api/findings/rules`, `POST /api/findings/run`, `GET /api/findings`, `PATCH /api/findings/:findingId/status`
- `GET /api/cases`, `POST /api/cases`, `GET /api/cases/:caseId`, `PATCH /api/cases/:caseId`, `POST /api/cases/:caseId/notes`
- `GET /api/graph`
