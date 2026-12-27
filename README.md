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
- **Investigation & case management**: Create cases linked to findings and evidence events, update status (`open` / `in_progress` / `closed`), and append investigator notes.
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
- **Server test suite (`vitest run`):** 5 test files, **17/17 tests passed**
  - `health.test.js` (2/2)
  - `ingestion.test.js` (5/5) — JSON/CSV ingestion, re-import deduplication, seed idempotency, append-only errors, `413` limit
  - `correlation_permissions.test.js` (5/5) — identities, sessions, timeline, permission history, escalations
  - `detection_cases_graph.test.js` (3/3) — 3 detection rules, case/notes lifecycle, access graph
  - `readonly_demo.test.js` (2/2) — `readOnlyDemo` health flag, reads allowed, all mutations blocked with `403`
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

## AI Tools Used & Code0 Usage
I used **Code0 (CodeZero) VS Code Extension** to inspect and understand the AccessGraph repository architecture, and used an AI coding assistant during initial scaffolding and implementation.

The entries below reflect only what is directly visible in the screenshots in `docs/screenshots/` and the git history (`180f416` → `3f911bc`):

1. **Repository understanding & code inspection**
   - **Task:** Read and trace the AccessGraph repository structure.
   - **What was asked:** *"Read this repository (AccessGraph..."* (and a queued task *"Trace event from ingestion to timeline"* visible in the sidebar).
   - **What Code0 showed:** Read `app.js`, `cases.js`, `CasesView.jsx`, `App.jsx`, 8 model files, service files, and ran a grep for `apiFetch`/`fetch(` across `client/src`.
   - **Accepted / rejected:** _Confirm in your own words before submission._
   - **How verified:** _Confirm in your own words before submission._
   - **Screenshot:** [docs/screenshots/chat.png](docs/screenshots/chat.png)

2. **Function & dependency mapping across routes/services**
   - **Task:** Document backend service functions (`ingestionService.js`, `csvParser.js`, `eventNormalizer.js`, `syntheticGenerator.js`, `appendOnly.js`) with inputs, outputs, and callers.
   - **What was asked:** Same *"Read this repository (AccessGraph..."* session (planning mode).
   - **What Code0 suggested:** Generated structured tables listing each function, its purpose, inputs, outputs, and callers, plus a note that route handlers are inline anonymous async functions.
   - **Accepted / rejected:** _Confirm in your own words before submission._
   - **How verified:** _Confirm in your own words before submission._
   - **Screenshot:** [docs/screenshots/working.png](docs/screenshots/working.png)

3. **Express route-to-service architecture graph**
   - **Task:** Visualize request entry routes and downstream service dependencies.
   - **What was asked:** Opened Code0's **Functions** view for `server/src/routes`.
   - **What Code0 showed:** Mapped 8 features / 24 routes (`findings.js`, `ingest.js`, `cases.js`, `permissions.js`, `events.js`, `identities.js`, `graph.js`, `sessions.js`, `health.js`, `timeline.js`) flowing through `detectionService.js`, `ingestionService.js`, `graphService.js`, `permissionService.js`, `correlationService.js`, `csvParser.js`, `db.js`, and `app.js`.
   - **Accepted / rejected:** _Confirm in your own words before submission._
   - **How verified:** _Confirm in your own words before submission._
   - **Screenshot:** [docs/screenshots/function.png](docs/screenshots/function.png)

*(Note: `git_tree.png` from `.dev/screenshots/` was held back because it displays a personal email address in the commit detail pane.)*

## Known Limitations
- **No authentication or RBAC:** Public deployments rely on `READ_ONLY_DEMO=true` to block writes.
- **Input validation depth:** Top-level payloads and query params are validated with Zod, but deep/nested empty-string normalization and custom source-specific schema adapters are limited.
- **Scaling:** Sequential per-row ingestion loop (fine for ≤5k rows/upload) and per-escalation event lookups are not optimized for high-volume production streams.
- **Application-level append-only only:** Mongoose hooks block ORM mutations, not direct MongoDB driver/shell updates.
- **Transitive npm audit findings:** `npm audit` on `server/` reported 6 transitive vulnerabilities not upgraded during this assessment.
