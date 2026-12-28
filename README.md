# AccessGraph

Access intelligence and forensics platform for investigating who accessed sensitive resources, with which permissions, what they did, and how identities, sessions, and resources connect.

> **Synthetic data notice:** All seeded identities, resources, sessions, events, and findings in this repository are 100% synthetic (`isSynthetic: true`).

## Live Link
- **Frontend:** _TBD (pending Vercel/Netlify deployment)_
- **Backend API:** _TBD (pending Render deployment; public deployment runs with `READ_ONLY_DEMO=true`)_

## Features That Actually Work
- **Idempotent JSON & CSV ingestion** (`POST /api/ingest/json`, `POST /api/ingest/csv`, `POST /api/ingest/seed`): Zod-validated, 5 MB upload limit, unique `{ source, eventId }` deduplication, preserves raw payload + `occurredAt` + `ingestedAt`, tracks batch metrics (`GET /api/ingest/batches`).
- **Append-only event & permission history**: Mongoose `appendOnly` plugin blocks update/delete queries on `Event` and `PermissionChange`. Effective permissions are computed by replaying immutable history over `baselineRoles`.
- **User/session correlation & activity timeline**: Aggregated identity stats (`GET /api/identities`), session details with touched resources (`GET /api/sessions/:sessionId`), filterable timeline (`GET /api/timeline`), and escalation correlation (`GET /api/permissions/escalations`).
- **Rule-based detection engine** (`POST /api/findings/run`): 3 explainable, idempotent rules stored separately from events (`recordKind: "inferred_finding"`):
  - `RULE-001` — Privilege Escalation Followed by Sensitive Access (60m window)
  - `RULE-002` — Rapid Multi-Geo Shift with Sensitive Export (60m window)
  - `RULE-003` — Repeated Denied Attempts Followed by Success on Sensitive Resource (15m window)
- **Investigation & case management**: Create cases linked to findings and evidence events, update status (`open` / `in_progress` / `closed`), and append investigator notes. Listing cases accepts only a strict `status` enum (`open`, `in_progress`, `closed`); unknown query keys and operator-style filters are rejected, and `caseId` path params must match `^[A-Za-z0-9_-]+$`.
- **Interactive access relationship graph**: React Flow graph connecting identities, sessions, resources, permission escalations, and inferred findings with distinct visual styling.
- **Read-only demo mode** (`READ_ONLY_DEMO=true`): Blocks all `POST`/`PUT`/`PATCH`/`DELETE` requests under `/api` with HTTP `403` and shows a read-only banner in the UI for unauthenticated public deployments.

## Architecture
- Separate `client/` (React 19, Vite 6, Tailwind CSS v4, `@xyflow/react`, Recharts) and `server/` (Node.js 26 Active LTS, Express 5, Mongoose 8, MongoDB, Zod).
- Server layers: `routes/` (validation & HTTP), `services/` (correlation, ingestion, detection, graph), `models/` (8 Mongoose schemas + `appendOnly` plugin).
- Observed facts (`recordKind: "observed_event"`) and inferred suspicion (`recordKind: "inferred_finding"`) live in separate collections and are styled distinctly in both API responses and UI views.

## Data Model Decisions
- **`Event` (`source` + `eventId` unique index):** Prevents duplicate ingestion when re-importing files while preserving the unmodified original payload in `raw`.
- **`PermissionChange` (immutable history):** Never overwritten; effective permissions are derived from `baselineRoles` + chronological grants/revokes.
- **`Finding` (separate from `Event`):** Stores `ruleId`, `ruleName`, `confidence`, `rationale`, and `evidenceEventIds` (`{ source, eventId }` pairs) so inferred suspicion is never mixed with observed facts.
- **`Case`:** Links findings, evidence references, and append-style notes for investigation tracking.

## Setup & Running Locally
```bash
# 1. Install dependencies
npm --prefix server ci
npm --prefix client ci

# 2. Configure environment (optional locally; defaults target 127.0.0.1:27017)
cp .env.example .env

# 3. Seed synthetic dataset (idempotent)
npm run seed

# 4. Run tests
npm test

# 5. Start backend (terminal 1) and frontend (terminal 2)
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

### Deployment Environment Variables
- **Backend (Render via [render.yaml](render.yaml)):** `NODE_ENV=production`, `READ_ONLY_DEMO=true`, `MONGODB_URI`, `CLIENT_ORIGIN` (comma-separated allowed origins).
- **Frontend (Vercel / Netlify):** `VITE_API_BASE_URL` pointing to the deployed backend URL (leave empty locally to use Vite's `/api` proxy).

## Verification & Test Results
Clean-clone check (`git clone` -> `npm ci` -> `npm test` -> `vite build`):
- **Server test suite (`vitest run`):** 6 test files, **21/21 tests passed**
  - `health.test.js` (2/2)
  - `ingestion.test.js` (5/5) — JSON/CSV ingestion, re-import deduplication, seed idempotency, append-only errors, `413` limit
  - `correlation_permissions.test.js` (5/5) — identities, sessions, timeline, permission history, escalations
  - `detection_cases_graph.test.js` (3/3) — 3 detection rules, case/notes lifecycle, access graph
  - `readonly_demo.test.js` (2/2) — `readOnlyDemo` health flag, reads allowed, all mutations blocked with `403`
  - `cases_security.test.js` (4/4) — strict case `status` filter, operator injection (`$ne`, `$gt`, `$where`, `$regex`), query-array pollution, malformed `caseId`
- **Client build (`vite build`):** succeeded.

## API Summary
| Area | Endpoints |
| :--- | :--- |
| Health | `GET /api/health` |
| Ingestion | `POST /api/ingest/json`, `POST /api/ingest/csv`, `POST /api/ingest/seed`, `GET /api/ingest/batches` |
| Events | `GET /api/events` |
| Correlation | `GET /api/identities`, `GET /api/identities/:identityId`, `GET /api/sessions`, `GET /api/sessions/:sessionId`, `GET /api/timeline` |
| Permissions | `GET /api/permissions/history`, `GET /api/permissions/identities/:identityId`, `GET /api/permissions/escalations` |
| Detection | `GET /api/findings/rules`, `POST /api/findings/run`, `GET /api/findings`, `PATCH /api/findings/:findingId/status` |
| Cases | `GET /api/cases`, `POST /api/cases`, `GET /api/cases/:caseId`, `PATCH /api/cases/:caseId`, `POST /api/cases/:caseId/notes` |
| Graph | `GET /api/graph` |

## How I used Code0

I used the **CodeZero (Code0)** VS Code extension on this repository to understand how AccessGraph is wired before relying on that picture of the code. I opened the `access-graph` workspace in Code0, asked it to read the repository, and queued a follow-up to trace an event from ingestion to the timeline. Code0 did the analysis: it walked the tree, read the server and the client, extracted functions with their inputs, outputs, and callers, mapped which routes depend on which services, and drew the connection graph. The screenshots below are from that session (27 Dec, planning mode on OpenRouter).

### 1. Reading the repository

I started from the Code0 chat with the prompt **“Read this repository (AccessGraph…”**. A second task, **“Trace event from ingestion to timeline”**, sat in the queue. Code0 checked the working tree, then read `app.js` and `cases.js`, the model files, the remaining models and services, the frontend API module, `CasesView.jsx`, and `App.jsx`. It also grepped `client/src` for `apiFetch` and `fetch(`. That pass is what connected the Express app, the eight Mongoose models, the ingestion → timeline path, and the React shell that calls those APIs.

![Code0 reading the AccessGraph repository: working tree, models, services, and the client API](docs/screenshots/chat.png)

### 2. Functions, dependencies, and the ingestion workflow

From the same read, Code0 extracted the backend functions that carry an event from a file into stored facts. The tables list what each function does, what it takes in, what it returns, and who calls it:

| Module | Functions Code0 extracted | Role in the workflow |
| :--- | :--- | :--- |
| `server/src/services/ingestionService.js` | `ingestEvents`, `seedSyntheticData`, `upsertObservedEntities`, `appendPermissionChangeIfPresent` | Normalize a batch, insert events idempotently, upsert identities, resources, and sessions, and append a permission change when the event carries one. `ingestEvents` is called from `ingest.js`. |
| `server/src/services/csvParser.js` | `parseCsv` | Turn CSV text into record objects. Called by `POST /api/ingest/csv`. |
| `server/src/services/eventNormalizer.js` | `normalizeIncomingEvent` | Shape a raw record into a schema-conformant event, or return a validation error. Called by `ingestEvents`. |
| `server/src/services/syntheticGenerator.js` | `generateSyntheticDataset` | Build the synthetic identities, resources, and events. Called by `seedSyntheticData`. |
| `server/src/models/plugins/appendOnly.js` | `enforceAppendOnly` | Mongoose plugin that blocks updates and deletes after create. Attached on `Event` and `PermissionChange`. |

Code0 also noted that route handlers stay as anonymous async functions inside each route file: they run Zod validation, call a service, and send JSON. They are not split into separate controller files, which matches this repo.

![Code0 function tables for ingestion, CSV parsing, normalization, synthetic data, and the append-only plugin](docs/screenshots/working.png)

### 3. Connections and the route graph

I then opened Code0’s **Functions** view on `server/src/routes`. Code0 named the folder (**8 features · Express / Fastify**, 24 routes) and drew the request graph:

- **Entry** — where requests arrive: `findings.js`, `ingest.js`, `cases.js`, `permissions.js`, `events.js`, `identities.js`, `graph.js`, `sessions.js`, `health.js`, `timeline.js`.
- **Goes through** — the modules those routes call: `detectionService.js`, `csvParser.js`, `ingestionService.js`, `permissionService.js`, `graphService.js`, `correlationService.js`, `db.js`, and `app.js`.

Solid lines are imports Code0 read from source. Dashed lines are inferred from names and were left as weaker evidence. That graph is the same split the app uses: route files validate HTTP, services own correlation, ingestion, detection, permissions, and the access graph.

![Code0 graph of Express route files and the services they flow through](docs/screenshots/function.png)

The product’s own access graph (`GET /api/graph`, React Flow in `GraphView`) is separate from this Code0 diagram. Code0’s graph is a map of the code. The in-app graph is a map of synthetic identities, sessions, resources, permission changes, and inferred findings.

## Known Limitations
- **No authentication or RBAC:** Public deployments rely on `READ_ONLY_DEMO=true` to block writes.
- **Input validation depth:** Top-level payloads and query params are validated with Zod, but deep/nested empty-string normalization and custom source-specific schema adapters are limited.
- **Scaling:** Sequential per-row ingestion loop (fine for ≤5k rows/upload) and per-escalation event lookups are not optimized for high-volume production streams.
- **Application-level append-only only:** Mongoose hooks block ORM mutations, not direct MongoDB driver/shell updates.
- **Transitive npm audit findings:** `npm audit` on `server/` reported 6 transitive vulnerabilities not upgraded during this assessment.
