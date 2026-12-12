# RecruitFlow Architecture

> **Status:** Proposed target architecture for the Frigga Cloud Software Developer Intern assessment. This document describes the current workspace separately from planned functionality; listed features and endpoints are not represented as implemented.

## Problem statement

IT recruiting work is split across candidate records, job requirements, application status updates, interviews, and reports. RecruitFlow is intended to give recruiters one place to manage that workflow, understand why a candidate matches a role, and keep applicant data isolated between users.

## Application objectives

- Provide authenticated, user-specific candidate, job, and application management.
- Track each application through a clear recruitment pipeline.
- Explain skill-match scores with matched and missing required skills.
- Schedule interviews and retain a useful activity history.
- Support search, filtering, pagination, dashboard summaries, and CSV export.
- Deliver a usable, responsive MVP with input validation, clear errors, and automated tests.

## Current workspace analysis

The following is evidence from the checked-out workspace and the supplied verified results, not a claim that the assessment features are complete.

| Area | Observed state |
|---|---|
| Repository layout | Top level contains `client/`, `server/`, `tests/`, and `docs/`, among other assessment folders. The `docs/` directory was empty when inspected. |
| Frontend | `client/package.json` defines Vite development, build, lint, and preview scripts. `client/src/main.jsx` mounts `App`; `client/src/App.jsx` is still the Vite starter counter/documentation screen, not a recruitment UI. |
| Frontend dependencies | React, React DOM, React Router, Axios, Recharts, Lucide, and React Hot Toast are declared. Vitest and Testing Library packages are also declared, but there is no frontend test script in the manifest. |
| Backend | `server/package.json` defines `node src/server.js`, native Node watch mode, and `node --test`. Its `src/` tree has folders for config, controllers, middleware, models, routes, services, utilities, and validators; no files were visible in those module folders during inspection. |
| Backend dependencies | Express, Mongoose, bcryptjs, jsonwebtoken, express-validator, Helmet, express-rate-limit, CORS, dotenv, Morgan, and Supertest are declared. These dependencies do not by themselves establish that their features are wired up. |
| Verified by the project owner | Node.js 26.15.0, Express 5.3.0, MongoDB Server 9.0.9, Mongoose 9.13.4, React with Vite 8.4.2, and Code0 2.3.2. MongoDB connectivity succeeded; an initial frontend build and ESLint verification passed; frontend and backend audits reported zero vulnerabilities. Nodemon was removed and native Node watch mode configured. These results are user-supplied and were not rerun for this document. |
| Tests and feature implementation | No recruitment implementation or test results were verified in the inspected source. The API, schemas, UI modules, and test cases below are proposals. |

## System architecture

### Proposed design

Use a small **modular monolith**: a React single-page application calls a versioned Express REST API, which owns validation, authorization, workflow rules, and persistence through Mongoose. MongoDB stores users and user-owned recruitment records. Keep matching and CSV generation as server-side services so the same rules apply to all clients and exports. This avoids distributed-service overhead for an MVP while keeping modules separable if the product grows.

```mermaid
flowchart LR
  Recruiter[Recruiter in browser]
  subgraph Frontend[React and Vite client]
    Router[Router and protected route]
    Pages[Dashboard, candidates, jobs, applications]
    Shared[Forms, tables, filters, feedback]
    Api[Axios API client]
  end
  subgraph Backend[Express API]
    Http[HTTP middleware: security, CORS, rate limits]
    Auth[Authentication and ownership middleware]
    Routes[Versioned REST routes]
    Services[Recruitment, matching, analytics, CSV services]
    Models[Mongoose models and validators]
  end
  DB[(MongoDB)]
  Recruiter --> Router --> Pages
  Pages --> Shared
  Pages --> Api --> Http --> Auth --> Routes
  Routes --> Services --> Models --> DB
```

### Request flow

1. The browser sends a JSON request to `/api/v1` over HTTPS.
2. Express applies security headers, CORS policy, request-size limits, and route-specific rate limits.
3. Authentication verifies the signed JWT and resolves the user identity. Resource handlers include that identity in every database query.
4. Request validators reject malformed data before service logic runs.
5. Services enforce workflow rules and use Mongoose models to read or update MongoDB.
6. A consistent JSON response or structured error is returned; the frontend displays loading, empty, success, and error states.

## Database schemas and relationships

The following are proposed logical schemas; exact Mongoose definitions and indexes are implementation work. Use MongoDB ObjectIds and timestamps. Store `ownerId` on every recruiter-owned record instead of relying on a populated reference for authorization.

| Collection | Proposed fields and constraints |
|---|---|
| `users` | `name`, normalized unique `email`, `passwordHash`, `createdAt`, `updatedAt`. Never return `passwordHash`. |
| `candidates` | `ownerId`, `firstName`, `lastName`, `email`, optional `phone`, `skills[]`, `experienceYears`, optional `location`, `notes`, timestamps. Skills are normalized strings; email is not globally unique because different users must not learn about each other's records. |
| `jobs` | `ownerId`, `title`, `department`, `location`, `description`, `requiredSkills[]`, optional `preferredSkills[]`, `status` (`open`, `paused`, `closed`), timestamps. |
| `applications` | `ownerId`, `candidateId`, `jobId`, `stage`, optional `source`, `appliedAt`, `updatedAt`. Enforce one application per owner/candidate/job with a compound unique index. |
| `interviews` | `ownerId`, `applicationId`, `scheduledAt`, `durationMinutes`, `type`, optional `locationOrLink`, `interviewer`, `status` (`scheduled`, `completed`, `cancelled`), timestamps. |
| `activities` | `ownerId`, optional `applicationId`, `candidateId`, or `jobId`, `actorId`, `type`, short human-readable `summary`, `occurredAt`, and minimal metadata needed for display. Append rather than overwrite history entries. |

### Relationships

- One user owns many candidates, jobs, applications, interviews, and activities.
- One candidate and one job can be linked through many applications across the system; for a particular owner, a candidate/job pair has at most one application.
- An application references exactly one candidate and one job and can have many interviews and activities.
- Candidate and job records are referenced by ObjectId, not embedded copies, so edits have one canonical source.
- Deleting a candidate or job with applications should be blocked or use an explicit archive policy; do not silently cascade-delete recruitment history.

### Indexes and query shape

Create indexes for `users.email` (unique), `{ ownerId, updatedAt }` on listable collections, `{ ownerId, stage }` and `{ ownerId, jobId, stage }` for application filtering, and `{ ownerId, scheduledAt }` for upcoming interviews. Add a unique `{ ownerId, candidateId, jobId }` index for applications. Apply `ownerId` to reads, updates, deletes, aggregations, and exports—not just initial list queries.

## REST API endpoint specifications

All routes below are **proposed** under `/api/v1`. JSON is used except CSV downloads. Protected endpoints require an authenticated recruiter. List endpoints return `{ data, pagination }`; single-resource endpoints return `{ data }`; failures use `{ error: { code, message, details? } }`. Never expose database internals, password hashes, or stack traces.

| Method and path | Purpose and request/response notes |
|---|---|
| `POST /auth/register` | Create user from `name`, `email`, and `password`; return safe user projection and establish authentication. |
| `POST /auth/login` | Verify credentials; return safe user projection and establish authentication. Generic credential failure response. |
| `POST /auth/logout` | Clear the authentication cookie and return `204`. |
| `GET /auth/me` | Return the authenticated user's safe profile. |
| `GET /dashboard` | Return owner-scoped counts by stage, open jobs, recent activity, and upcoming interviews. |
| `GET /candidates` | Search/filter/paginate with `q`, `skill`, `page`, `limit`, and supported sort. |
| `POST /candidates` | Create candidate. |
| `GET /candidates/:candidateId` | Return candidate and a bounded/paginated application summary. |
| `PATCH /candidates/:candidateId` | Update allowed candidate fields; write an activity when appropriate. |
| `DELETE /candidates/:candidateId` | Archive or reject deletion when applications exist; return `204` only when policy permits. |
| `GET /jobs` | Filter and paginate by status, location, and search text. |
| `POST /jobs` | Create job with required and preferred skills. |
| `GET /jobs/:jobId` | Return job and a paginated owner-scoped application summary. |
| `PATCH /jobs/:jobId` | Update job fields and status. |
| `DELETE /jobs/:jobId` | Archive or reject deletion when applications exist; no silent cascade. |
| `GET /applications` | Filter by `stage`, `jobId`, `candidateId`, and search; paginate. |
| `POST /applications` | Link an owned candidate to an owned job; return `409` for duplicate pair. |
| `GET /applications/:applicationId` | Return application with candidate, job, interviews, and recent activity after ownership checks. |
| `PATCH /applications/:applicationId/stage` | Move to a valid stage and append a stage-change activity. |
| `DELETE /applications/:applicationId` | Remove or archive according to a documented retention policy. |
| `GET /jobs/:jobId/matches` | Return candidate match explanations for the owner's job, paginated and based on the deterministic skill rule below. |
| `GET /applications/:applicationId/match` | Recompute and return score, matched skills, missing required skills, and algorithm version. |
| `GET /applications/:applicationId/interviews` | List interviews for an owned application. |
| `POST /applications/:applicationId/interviews` | Schedule interview; reject invalid date/duration and optionally warn on interviewer overlap. |
| `PATCH /interviews/:interviewId` | Reschedule or update status for an owned interview. |
| `DELETE /interviews/:interviewId` | Cancel or delete according to retention policy. |
| `GET /reports/applications.csv` | Stream only the authenticated user's filtered application report with safe CSV encoding. |
| `GET /activities` | Filter and paginate the authenticated user's activity feed. |

### List and status conventions

- Use `page` (1-based) and `limit` (default 20, maximum 100); return `total`, `page`, `limit`, and `pages`.
- `q` searches a small, documented set of fields; escape/avoid treating input as a MongoDB regular expression or query fragment.
- Use a stable secondary sort key such as `_id` for consistent pagination.
- Suggested application stages: `new`, `screening`, `interview`, `offer`, `hired`, `rejected`. Stage changes must follow an explicit transition policy; terminal stages should not be reopened implicitly.
- Use `400` for invalid input, `401` for missing/invalid authentication, `404` for missing or non-owned resources, `409` for duplicates or conflicts, `429` for rate limits, and `500` only for unexpected server errors.

## Frontend component architecture

Organize by workflow, keeping shared layout and API behavior reusable:

- **App shell:** `App`, router, navigation, responsive sidebar/header, global error boundary, toast/feedback host.
- **Auth:** login/register forms and protected-route behavior.
- **Dashboard:** summary cards, stage chart, upcoming interviews, and recent activity.
- **Candidates:** searchable list, candidate form/detail, skill chips, and application history.
- **Jobs:** searchable list, job form/detail, required/preferred skills, and match results.
- **Applications:** pipeline/list, stage control, application detail, match explanation, interview list and scheduling form.
- **Shared UI:** accessible form fields, confirmation dialog, loading/empty/error states, pagination, filter controls, and responsive table/card layouts.
- **Data access:** one Axios client for base URL, authentication credentials, and consistent error parsing; feature API modules should not issue ad hoc requests from presentational components.

Keep the first UI intentionally small: build navigation and CRUD/list/detail paths before charts or advanced pipeline interactions. Use React Router already declared in the client manifest. Recharts is available for a basic dashboard, but avoid adding a state-management dependency before real needs emerge.

## Authentication and authorization design

- Hash passwords with bcryptjs using a deliberate work factor; compare hashes with the library and never store or log plaintext passwords.
- Sign short-lived JWTs with a strong environment-provided secret, explicit issuer/audience, and expiry. Reject absent, malformed, expired, or incorrectly signed tokens.
- Prefer a `Secure`, `HttpOnly`, `SameSite=Lax` cookie for browser authentication; clear it on logout. Require HTTPS outside local development, configure credentialed CORS for explicit trusted origins, and protect cookie-authenticated state-changing requests with Origin checks and a CSRF token strategy.
- Do not put credentials in URLs or browser `localStorage`. Keep token claims minimal (`sub`, issued/expiry time); load the user identity from `sub`.
- Apply ownership scoping in every resource query and aggregation. For nested resources, verify the owner on the referenced application/candidate/job too; an ObjectId alone is not authorization.
- Return `404` for inaccessible resource IDs to avoid confirming another user's records exist. Keep user administration and cross-tenant access out of the MVP.

## Explainable skill matching algorithm

Use a deterministic baseline over a job's **required skills**; it is inexpensive, testable, and explainable without external AI services.

1. Normalize each skill by trimming whitespace, collapsing repeated spaces, and case-folding with a consistent locale-independent rule. Preserve a display label separately if desired.
2. Deduplicate normalized required skills and candidate skills.
3. `matchedSkills = requiredSkills ∩ candidateSkills`.
4. `missingSkills = requiredSkills − candidateSkills`.
5. For a job with one or more required skills, `score = round(100 × matchedSkills.length / requiredSkills.length)`.
6. Return `{ score, matchedSkills, missingSkills, algorithm: "required-skill-overlap-v1" }`; show the matched and missing lists next to the percentage.
7. If no required skills are defined, return `score: null` and an explanatory reason rather than implying a 100% match.

This is a screening aid, not a hiring decision. It does not infer synonyms, proficiency, recency, or years of experience. Do not rank protected characteristics or use this score as an automated rejection decision. Optional skills can be displayed but should not affect the MVP percentage until the scoring policy is explicitly documented.

## Validation rules

Validate at the API boundary, then reinforce invariants in Mongoose schemas and MongoDB indexes:

- Trim strings; reject empty required values, unexpected types, oversized strings, and unknown fields where practical.
- Normalize email to lowercase and validate its shape; enforce uniqueness for user accounts.
- Require a password policy with a reasonable minimum length (for example 12 characters); do not impose arbitrary complexity rules that encourage weak workarounds.
- Bound candidate experience to a non-negative, plausible range; constrain phone length and allow international formats rather than one country-specific regex.
- Require non-empty job title and status from the enum; cap description length and skill-list size; normalize/deduplicate skill entries.
- Validate all path IDs as ObjectIds before querying. Validate pagination as positive integers and clamp or reject limits above 100.
- Allow only declared sort/filter fields. Treat search text as literal data and bound its length.
- Validate stage/status transitions in service logic, not only with a schema enum.
- Require interview dates to be valid and in the future when scheduling; constrain duration to a documented range; allow timezone-aware ISO-8601 input.
- For CSV filters, apply the same validation and owner scope as JSON endpoints.

## Security controls

- Use Helmet, explicit CORS allowlists, TLS in deployment, request body size limits, and route-specific rate limits (especially login/register).
- Use parameterized Mongoose query construction; never pass user-supplied objects directly into MongoDB filters or update operators.
- Prevent mass assignment with explicit create/update allowlists and safe response projections.
- Enforce tenant ownership at the query layer for reads, writes, nested population, counts, analytics, and exports.
- Sanitize/escape CSV cells beginning with formula characters such as `=`, `+`, `-`, or `@`; use correct content type and attachment filename.
- Avoid logging passwords, JWTs, full candidate notes, or unnecessary personal data. Keep production errors generic and record request IDs for troubleshooting.
- Store secrets only in deployment environment configuration; validate required configuration at startup and do not commit real `.env` files.
- Keep activity metadata minimal and append-only to reduce accidental tampering; define a retention and deletion policy before production use.
- Monitor dependency advisories and run audits in CI; the supplied zero-vulnerability audit results apply only to the initial audited dependency state.

## Testing strategy

Testing is planned; no feature tests were verified in the inspected workspace.

| Layer | MVP coverage |
|---|---|
| Unit | Skill normalization, duplicate handling, score/missing-skill calculation, stage transition rules, validators, and CSV escaping. |
| API integration | Auth registration/login/logout, invalid input, duplicate application, interview scheduling, error shape, and owner scoping across every resource type. Use an isolated test database or a deterministic database fixture; never run destructive tests against a developer database. |
| Frontend component | Accessible form validation, loading/error/empty states, pagination/filter interactions, protected route behavior, and rendering an explainable match result. Existing Testing Library and Vitest dependencies can support this once a test script and configuration are added. |
| End-to-end/manual | Register/login, create candidate and job, apply candidate, change stage, inspect match explanation, schedule interview, view dashboard, and export CSV. Check keyboard navigation and narrow-screen layout. |
| Regression/build | Run the existing server `npm test` and client `npm run lint` / `npm run build`; add a client test script before expecting an automated frontend test command. Test dependency audits separately in CI. |

Tests must prove user A cannot read, modify, delete, count, or export user B's records, including via nested IDs and query filters. Test boundary cases for every percentage and date rule.

## Edge cases

- No required job skills: score is unavailable (`null`), not 100%.
- Skills differ only by case, spacing, or duplicates: normalize and compare deterministically; do not fuzzy-match abbreviations in the MVP.
- Candidate/job deleted or archived while an application exists: reject destructive deletion or follow an explicit archive policy; preserve history.
- Duplicate application request under retries: unique index prevents duplicates and API returns a stable `409`.
- Two simultaneous stage updates: validate the current state and make updates atomic; activity history should reflect only committed transitions.
- Expired, malformed, or revoked/rotated signing secret token: reject authentication; short token expiry bounds exposure where immediate revocation is not implemented.
- Interview date near a daylight-saving transition: require timezone-aware input and store UTC instants.
- Search terms containing Mongo operators or regex metacharacters: treat as literal, bounded strings.
- Empty results, page beyond last page, and concurrent list changes: return stable pagination metadata and a useful empty state.
- CSV values containing commas, quotes, line breaks, spreadsheet formulas, or personal data: quote/escape safely and include only requested columns and owner-scoped records.
- Unicode names and international phone numbers: accept valid Unicode and avoid over-restrictive formats.
- Large match/report datasets: paginate or stream; cap request work and avoid loading all records into memory.

## Technical limitations

- The inspected frontend is still the Vite starter, and the backend module folders had no visible source files. This is a target design, not an implementation inventory.
- A single-user-per-account owner model does not provide team workspaces, granular roles, or shared recruiting pipelines.
- Skill overlap is explainable but shallow; it can miss equivalent skills and must not substitute for recruiter judgment.
- JWT logout by cookie clearing does not revoke a copied token immediately. Short expiry limits this exposure; refresh-token rotation or a denylist is a later decision if needed.
- MongoDB aggregations, text search, and indexes require performance testing with realistic data; basic substring search will not scale as well as a dedicated search service.
- The proposed design does not cover resume file storage/scanning, email/calendar integrations, notifications, SSO, audit retention requirements, or production hosting/observability.
- User-supplied build, lint, connectivity, and audit results have not been independently rerun during this documentation task.

## Implementation priorities

Prioritize a working MVP in this order; defer optional complexity until core flows and data isolation are proven.

1. **Foundation:** startup/config validation, MongoDB connection, Express app/error handling, security middleware, and test setup.
2. **Auth and ownership:** register/login/logout, password hashing, JWT verification, and owner-scoped query patterns; test cross-user isolation early.
3. **Core records:** candidate and job CRUD/list/detail with validation, pagination, search, and safe archive behavior.
4. **Applicant tracking:** application creation, duplicate prevention, stage transitions, and activity history.
5. **Matching and interviews:** deterministic skill explanation, interview scheduling, and their focused tests.
6. **Usable React workflows:** auth screens, responsive shell, candidate/job/application lists and forms, detail pages, and clear UI states.
7. **Dashboard and CSV:** owner-scoped metrics and safe export after the underlying data model is stable.
8. **Hardening:** broader integration/end-to-end coverage, accessibility review, realistic-data performance checks, deployment secrets/TLS/CORS review, and operational monitoring.

Do not introduce a microservice architecture, external AI matching API, elaborate role system, or extra state-management/search dependencies for the MVP.
