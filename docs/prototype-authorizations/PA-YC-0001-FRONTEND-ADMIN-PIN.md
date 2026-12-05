# PA-YC-0001 — Frontend admin temporary-PIN assignment and reset

## Owner authorization and current status

| Field | Authorized value |
| --- | --- |
| Date | 2026-12-05 |
| Owner | YuvaCrix Repository Owner |
| Mode | Local, non-production prototype |
| Frontend worktree | `/Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web` |
| Frontend branch and baseline | `codex/yc-0001-frontend` at `f07ee7db3433041b918d673f67f9fe1184bd4019` |
| Backend contract worktree | `/Users/jigarpariyar/Projects/yuvacrix-api` |
| Backend contract branch and commit | `codex/yc-0001-integration` at `6b4d07292afaa4176828eb1c4e50ae141bdde9d4` |
| Canonical contract | Backend `docs/specs/features/YC-0001-strict-otp-pin-authentication/spec.md`, §§10, 12 and 12.1 |
| Canonical scope amendment | Revision 6 Proposed at the stated backend baseline; not formal production approval |
| Implementation activation | **ACTIVE** — owner approved bounded frontend implementation on 2026-12-05 under task `YC-0001-FRONTEND-ADMIN-PIN-IMPLEMENT` |
| Completion point | Stop for human VS Code diff review; no commit is authorized |

The owner authorized a bounded local prototype on 2026-12-05. Repository
governance was checked before this record was written. This record does not
close any OPEN item or approve any formal SDD, independent-review, verification,
release, or production gate. Independent Security, API, Frontend, Operations,
and all formal production approvals remain Pending.

The Repository Owner's scope direction for task
`YC-0001-ADMIN-FRONTEND-SCOPE-APPROVAL` was supplied on 2026-12-05. The
separate implementation activation for this bounded frontend increment was
explicitly approved on 2026-12-05 under task
`YC-0001-FRONTEND-ADMIN-PIN-IMPLEMENT` and is recorded below.

**Implementation status: ACTIVE for the bounded local prototype only.** At the initial read-only scope check, this
frontend had no platform-admin user-management page, admin login/session state,
or admin API client; its only `admins` page manages volleyball tournament
administrators. The Repository Owner's 2026-12-05 direction now approves a
minimal standalone PIN UI scope proposal and the canonical Proposed revision 6
records the bounded non-goal amendment. That canonical specification remains
Proposed and is not formal production approval. The consumer `ProtectedRoute`,
credentials, API cache and refresh interceptor cannot be reused as the admin
session.

## Owner implementation activation — local prototype only

On 2026-12-05, the YuvaCrix Repository Owner explicitly activated this record
for the bounded local, non-production implementation in task
`YC-0001-FRONTEND-ADMIN-PIN-IMPLEMENT`. The authorization is limited to the
frontend worktree and baseline in the table above, on branch
`codex/yc-0001-frontend`, with the backend contract at the recorded commit.
It permits the two approved routes, an isolated admin RTK Query/API boundary
and ephemeral admin principal state, minimal typed user search/selection,
separate effective permission gates, reason and confirmation UX, CSRF-aware
assign/reset requests, one-time temporary-PIN reveal/cleanup, focused tests,
and architecture documentation needed to explain those changes. No dependency
or backend changes are authorized.

Tests must mock HTTP for unit/component behavior. Any live browser/API exercise
must use an independently verified disposable local target; this activation
does not authorize creating/deleting a database or bootstrapping the CSRF
ledger. The separate exact-target and key-version approval remains required
for ledger bootstrap. Production services, credentials, data, and real PIN
delivery are prohibited.

The activation expires at the requested human VS Code diff-review checkpoint
for this increment, or immediately on owner revocation or any scope/prerequisite
conflict. No commit, push, merge, deployment, CI/CD change, new worktree, or
production operation is authorized. This activation satisfies no formal
specification, independent-review, verification, release, or production gate.

## Frozen backend contracts and frontend boundary

The UI slice is limited to the existing platform-admin user-management
surfaces and these backend contracts:

- `GET /api/v1/admin/auth/me` returns the authenticated admin principal,
  including effective `permissions`. UI visibility may reflect only the
  returned `pin.assign` or `pin.reset` permission; backend authorization stays
  authoritative.
- `GET /api/v1/admin/csrf-token` requires the active admin session and exact
  configured admin Origin. It returns `{ success: true, csrfToken }` and sets
  `yc_admin_csrf`. Keep the returned token in ephemeral memory and send it as
  `X-Yuvacrix-CSRF` with credentialed requests. Do not persist or log it.
- `POST /api/v1/admin/users/:userId/pin/assign` accepts `{ reason }` with a
  trimmed length of 3–500. It requires the independent admin session,
  `pin.assign`, and canonical CSRF validation. Success is HTTP 201 with
  `{ success: true, temporaryPin, expiresAt }`; the plaintext is a one-time
  reveal after commit and the response is no-store/no-cache.
- `POST /api/v1/admin/users/:userId/pin/reset` accepts the same reason shape,
  requires `pin.reset`, explicit confirmation in the UI, and canonical CSRF.
  Success is HTTP 200 with the same one-time reveal shape and no-store/no-cache
  response. Reset revokes prior credentials, activation grants, and consumer
  sessions atomically.
- Preserve canonical error statuses: 401 unauthenticated; 403 missing
  permission, CSRF, or Origin; 404 generic target absence; 409 conflict;
  429 throttled; 503 dependency unavailable. Never display or log backend
  secret values or infer a permission from role names.

The backend implementation confirms separate HTTP-only admin access/refresh
cookies, an independent `admin/auth/login` and `admin/auth/me` flow, exact-Origin
CSRF, the CSRF cookie/header equality and session binding, separate
`pin.assign` and `pin.reset` permissions, and no default-role grant. It also
provides `GET /api/v1/admin/users` with `search`, `skip`, and `limit`, gated by
`users.read`. The frontend currently has no integration for these admin
contracts. The scope is implementable with a separate RTK Query API instance
and an in-memory-only admin principal; the consumer base API interceptor must
not be reused.

## Owner-approved scope and active implementation boundary

The owner-approved local scope direction is limited to `/admin/login` and
`/admin/pin-management`: separate admin login/session using existing backend
admin auth and CSRF endpoints, lookup through the existing admin user API only
with effective `users.read`, independent action gates for `pin.assign` and
`pin.reset`, required reason, explicit reset confirmation, one-time successful
PIN reveal, generic contract-status handling, and sensitive component-state
cleanup on dismissal/navigation. Admin state must remain separate from consumer
auth state; admin 401 responses must not enter the consumer refresh/logout
flow. No full dashboard or unrelated admin-management feature is authorized by
this scope direction.

Keep temporary PINs and CSRF tokens out of browser storage, URLs, logs,
analytics, and persistent query cache. No real PIN delivery is permitted. The
owner separately activated implementation on 2026-12-05 as recorded above;
work remains limited to this local prototype and the approved boundary.

Automated tests use mocked HTTP boundaries for UI behavior. A separately
verified disposable backend is required for browser integration. Include
permission boundaries, independent assign/reset permission checks, reason
validation, reset confirmation, CSRF bootstrap/header/cookie behavior, 401,
403, 409, 429 and 503 handling, one-time reveal and cleanup, and OTP/PIN-login
regression.

Explicit exclusions: backend changes; admin permission-management UI; a full
admin dashboard and unrelated admin-management functionality; consumer PIN
login changes; frontend/E2E infrastructure changes; real PIN delivery;
production data or credentials; dependency upgrades; CI/CD; commits; pushes;
merges; deployments; and new worktrees. The separately scoped minimal PIN UI
is only a local prototype direction and remains inactive pending implementation
activation.

## Local browser acceptance test plan — blocked pending bootstrap target approval

This is a plan, not evidence of browser execution or owner feature acceptance.
The two prototype routes and their admin session integration now exist. Do not
create the browser fixture database or start a destructive setup from this
plan alone.

### Local startup prerequisites

1. Use only loopback services and a newly named disposable MongoDB replica set
   database. MongoDB transactions are required. Never point `MONGO_URI`, a
   browser, or a script at an existing, shared, staging, or production
   database.
2. Before the CSRF-dependent browser scenarios, obtain a separate explicit
   owner authorization naming both the exact disposable database and the
   active CSRF key version. Verify loopback host, replica-set identity, target
   isolation, fresh ledger, and durable uninitialized-state confirmation. The
   one-time CSRF-ledger CLI bootstrap must not be run without that separate
   authorization. No such target/version approval is recorded here.
3. Configure backend `API_PREFIX=api/v1`, `PORT=3006`,
   `ADMIN_CORS_ORIGIN=http://localhost:3000`, and include that exact frontend
   origin in credentialed CORS. Set frontend `NEXT_PUBLIC_API_URL` to
   `http://localhost:3006/api/v1`. These are local-only candidate values; the
   selected admin frontend origin must be the exact same Origin configured on
   the backend.
4. Use only local-only random key material kept in ignored environment files:
   separate 32-byte Base64 CSRF keys and the required independent auth key
   families, plus synthetic admin JWT secrets meeting backend validation. Do
   not copy the repository's existing `.env`, insert secrets in this record,
   or reuse keys across families. Set `LOGIN_WITH_OTP=true` or `false` only for
   the scenario being run. No external SMS provider or real credential is
   needed for the synthetic test-user path.
5. Start the backend with `npm run start:dev` and the frontend with
   `npm run dev` only after the disposable-target preflight. Browser requests
   must use the configured exact Origin and credentialed cookies. If the
   ledger is absent, inconsistent, or unavailable, CSRF-dependent operations
   must fail closed; do not attempt implicit or startup bootstrap.
6. The routes are implemented in this prototype. A browser session must not
   be fabricated by copying tokens into localStorage or by using consumer
   cookies. Live browser acceptance for CSRF-protected mutations remains
   blocked until a separate owner authorization names the exact disposable
   MongoDB target and active CSRF key version for ledger bootstrap; this
   prototype activation does not grant it.

### Safe synthetic account setup

- Use a disposable database only. Create one synthetic local admin with the
  backend's local bootstrap mechanism and a `.test` email plus a generated,
  local-only password that is never committed or logged. The default role has
  no `pin.assign` or `pin.reset`; provision each permission only through the
  canonical audited `admins.manage` permission endpoint after valid admin
  authentication and CSRF bootstrap.
- Create one synthetic consumer through the backend's test-user mechanism
  using a generated ten-digit test mobile and fixed synthetic OTP. Confirm the
  enabled test-user record exists before requesting OTP so no SMS provider is
  called. Complete the existing OTP flow once to create the local consumer,
  then use the admin user list to select that returned user ID. Never use a
  real phone number or user record.
- Keep synthetic account credentials in local process/environment input only.
  No account or password values belong in source, test snapshots, browser
  storage, logs, or analytics.

### Browser scenarios and expected results

| Area | Scenario | Expected result |
| --- | --- | --- |
| Consumer OTP | With `LOGIN_WITH_OTP=true`, request and verify the synthetic test OTP | Existing OTP screen and cookie session work; no admin controls or PIN fallback appear |
| Consumer PIN | With `LOGIN_WITH_OTP=false`, use a provisioned temporary PIN and complete activation, then private-PIN login | Existing PIN-only policy is honored; no OTP fallback; successful auth follows `/mode` or `/on-boarding` according to profile state |
| Admin identity | Log in through the selected platform-admin UI; load `/admin/auth/me` | Admin session is separate from consumer session; effective `permissions` are read from backend |
| Permission boundary | Test actors with only `pin.assign`, only `pin.reset`, and neither | Only the matching action is offered; direct unauthorized API requests remain 403 |
| CSRF | Bootstrap token, then submit each mutation with exact Origin, credentialed cookies, matching CSRF cookie and `X-Yuvacrix-CSRF` | Valid request proceeds; missing/mismatched token or Origin is rejected; token stays only in memory |
| Assign | Select an eligible unprovisioned synthetic user, submit a valid reason | One HTTP 201 one-time temporary-PIN reveal after commit; no-store headers; dismissing/navigating clears PIN |
| Assign validation/errors | Empty/short/overlong reason; already provisioned target; 401, 403, 409, 429, 503 | No mutation for invalid reason; generic safe errors; no PIN shown on failure |
| Reset | Select a provisioned synthetic user, enter valid reason, cancel confirmation | Cancel sends no request and reveals no PIN |
| Reset success | Confirm reset with `pin.reset` permission | One HTTP 200 one-time replacement PIN reveal; stale private/temporary credentials, grants and consumer sessions fail after commit |
| Reset failures | Invalid reason, missing reset permission, CSRF failure, conflict, throttle or dependency outage | Safe generic errors; no plaintext PIN; sensitive state is cleared |
| Responsive | Repeat eligible, unauthorized, success, confirmation and error screens at narrow mobile and desktop viewport sizes | Controls remain readable, keyboard accessible, focus is visible, dialogs fit, and buttons are reachable without horizontal overflow |
| Cleanup | Dismiss reveals, log out both principals, stop local services | No PIN/grant/CSRF token in storage, URL, logs or analytics; remove test users/accounts only from the exact disposable database, then drop only that authorized disposable database |

The plan does not authorize CSRF ledger bootstrap, permission grants, database
creation/deletion, SMS delivery, or any production operation. Separate target
and key-version bootstrap authorization remains mandatory.

## Implementation and verification evidence — 2026-12-05

| Phase | Command / evidence | Result |
| --- | --- | --- |
| RED — admin session boundary | `npm test -- src/store/api/adminApi.test.ts` against the bare admin RTK Query scaffold | One behavioral failure: admin `/me` returned 401 instead of recovering through the admin refresh endpoint. No consumer refresh request was permitted. |
| GREEN — admin session boundary | Same test after adding admin-only single-flight refresh, retry, and expiry cleanup | Pass; the request sequence is admin `/me` → admin `/refresh` → admin `/me`. |
| RED — login UI | `npm test -- src/app/admin/_components/AdminLoginForm.test.tsx` with render-only mechanical scaffold | 2 tests failed because the email/password form and submission behavior were absent. |
| GREEN — login UI | `npm test -- src/app/admin/_components/AdminLoginForm.test.tsx` after implementation | Pass; success routes through the admin login callback, failures are generic and password state clears. |
| RED — PIN management UI | `npm test -- src/app/admin/_components/AdminPinManagementPanel.test.tsx` with render-only mechanical scaffold | 4 behavioral tests failed because permission-gated search/actions and the reveal/confirmation flow were absent. |
| GREEN — PIN management UI | `npm test -- src/app/admin/_components/AdminPinManagementPanel.test.tsx` after implementation | Pass; search/action permissions, reason, confirmation, generic errors, one-time reveal, and cleanup are covered. |
| RED — admin API surface | `npm test -- src/store/api/adminApi.contract.test.ts` before endpoint definitions | Failed as expected: the isolated API exposed no contract endpoints. |
| GREEN — API, UI, and integration regressions | `npm test -- src/app/admin src/store/api/adminApi` | 6 files, 25 tests passed. |
| Consumer authentication regression | `npm test -- 'src/app/(login)/login'` | 6 files, 36 tests passed. |
| Full frontend suite | `npm test` | 14 files, 69 tests passed. |
| TypeScript | `npx tsc --noEmit` | Passed. |
| Lint | `npm run lint` | Passed with seven existing React hook warnings outside the changed paths. |
| Production build | `npm run build` | Passed; both `/admin/login` and `/admin/pin-management` were generated. Existing unrelated hook warnings and the stale Browserslist database notice remain. |
| Diff whitespace | `git diff --check` | Passed. |

No live backend or browser acceptance was run. The tests use mocked HTTP and
synthetic values. The CSRF ledger bootstrap was not executed. Initial test
harness setup issues (missing test API base URL, Request URL extraction, and
expected `/api/v1` path prefix) were corrected and were not counted as
behavioral RED evidence.

## Review and gate status

The owner-approved local scope amendment is recorded in canonical Proposed
revision 6 and implementation activation is recorded in this frontend
authorization. The implementation checkpoint is human VS Code diff review;
this is not owner feature acceptance. Use:

```text
code /Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web
```

Independent Security, API, Frontend, and Operations approvals; OPEN-005,
OPEN-007, OPEN-011, OPEN-012, OPEN-013, and all formal production gates remain
Pending. The owner-approved scope direction is not owner feature acceptance or
formal production approval. No commit, CSRF ledger bootstrap, or production
operation is authorized.
