# PA-YC-0001 — Frontend consumer login prototype

## Authorization

| Field | Authorized value |
| --- | --- |
| Date | 2026-12-05 |
| Owner | YuvaCrix Repository Owner and Product Owner |
| Purpose | Bounded local, non-production YC-0001 frontend learning and verification |
| Repository | `/Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web` |
| Worktree | `/Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web` |
| Branch | `codex/yc-0001-frontend` |
| Baseline | `dc36260512d65fcd069df3d5d969f2686ca091d6` |
| Backend contract repository | `/Users/jigarpariyar/Projects/yuvacrix-api` |
| Backend contract branch | `codex/yc-0001-integration` |
| Backend contract commit | `6b4d07292afaa4176828eb1c4e50ae141bdde9d4` |
| Canonical contract | `docs/specs/features/YC-0001-strict-otp-pin-authentication/spec.md` at the backend commit above |
| Completion point | Stop at the mandatory human VS Code diff review; owner acceptance, rejection, or revocation ends this authorization |

This authorization is effective only in the repository, worktree, branch, and
baseline lineage listed above. It does not approve the canonical specification
or any formal SDD, independent-review, verification, release, or production
gate. All `OPEN-###` items and formal gates remain Pending.

## Authorized prototype scope

- Integrate public `GET /auth/login-policy` through the existing RTK Query
  `baseApi` and distinguish loading, `OTP`, `PIN`, and unavailable states.
- Preserve the existing OTP login behavior when the authoritative policy is
  `OTP`, with no stale-policy or automatic OTP fallback in `PIN` mode.
- Integrate public `POST /auth/login-pin` through `baseApi` for consumer private
  PIN login, existing cookie/session behavior, `setCredentials`, and the
  existing `/mode` or `/on-boarding` routing decision.
- Add accessible, masked six-digit PIN entry with safe focus, paste, validation,
  loading, and generic error behavior.
- Refetch authoritative policy on `LOGIN_METHOD_DISABLED` and replace the active
  form without selecting another method locally.
- Add focused unit/component tests and the minimum local test harness required
  to execute them.

## Permitted files and dependencies

Changes are limited to the nearest relevant files under:

- `src/app/(login)/login/`;
- `src/store/api/authApi.ts` and the narrowly necessary authentication handling
  in `src/store/api/baseApi.ts`;
- `src/types/auth.ts` and existing auth state/routing integration when required;
- focused test files and test setup/configuration;
- `package.json` and `package-lock.json` for exact compatible versions of
  `vitest`, `jsdom`, `@testing-library/react`, and
  `@testing-library/user-event` plus their package-manager-resolved transitive
  dependencies; and
- architecture/testing documentation only when the implemented prototype
  changes documented frontend patterns.

No unrelated dependency upgrade or frontend refactor is authorized.

## Test and data boundary

- Tests must use component-local fixtures, mocks, and synthetic values only.
- Tests must not call the backend, SMS providers, production services, real
  users, or real credentials.
- PINs and credentials must not be written to logs, snapshots, analytics,
  persistent browser storage, URLs, or test artifacts.
- Local lint, TypeScript, production build, and focused test execution are
  authorized. CI workflow and coverage-service changes are prohibited.
- Installing the exact compatible test dependencies named above in this local
  worktree is authorized.

## Explicit exclusions

- temporary-PIN verification or activation UI for the consumer-login increment
  recorded below (those screens are authorized only by the separate activation
  increment below);
- admin PIN assignment, reset, permission, authentication, or CSRF UI;
- backend files, behavior, configuration, data, or tests;
- production data, services, credentials, configuration, or access;
- CI/CD, deployment, push, merge, rebase, commit, or new worktree operations;
- broad dependency upgrades and unrelated frontend changes.

## Review, expiry, and revocation

Before any commit checkpoint, the implementation agent must stop and provide:

- `code /Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web`;
- exact branch, HEAD, worktree, status, and staged/unstaged/untracked files;
- staged and unstaged diff summaries and the complete implementation diff;
- exact RED, GREEN, refactor/regression, lint, TypeScript, and build evidence;
- security, compatibility, exclusions, skipped evidence, and remaining risks.

This authorization expires at that review checkpoint and is revoked immediately
by owner instruction, a different branch/worktree, a baseline outside the
authorized lineage, production access, real credential use, or scope expansion.
Continuing after review requires a new explicit owner instruction. No commit is
authorized by this record.

## Foundation status

- Governance mechanism: recorded for this local prototype.
- Test harness: Vitest 4.1.12, jsdom 27.4.0, React Testing Library 16.3.3,
  and user-event 14.6.14 configured with one passing smoke test.
- Foundation verification on 2026-12-05: `npm test`, `npx tsc --noEmit`,
  `npm run lint`, and `npm run build` passed. Lint and build retained seven
  pre-existing `react-hooks/exhaustive-deps` warnings in unrelated files.
- A read-only `npm audit --json` reported 22 unresolved findings (10 moderate,
  10 high, 2 critical) rooted in the existing Next.js, Axios, Zod, and lint
  dependency graph; none of the four newly declared direct test packages was a
  reported vulnerability root. Remediation would require unrelated or major
  dependency changes and is excluded from this prototype foundation.
- TDD classification: harness setup was mechanical scaffolding. Two initial
  smoke attempts were BLOCKED before test execution by Next's preserved JSX
  setting; explicit test-only Oxc JSX transformation resolved the harness, and
  the unchanged smoke test then passed. No behavioral RED was claimed.
- Prototype implementation: not started.
- Formal SDD and release status: Pending; unchanged.

## Consumer-login implementation increment — 2026-12-05

The YuvaCrix Repository Owner and Product Owner explicitly authorizes one new
bounded local, non-production implementation increment from frontend baseline
`188e760600db1f006ee4c6c9b0d3ca61afba9e6d` on
`codex/yc-0001-frontend`. The canonical backend contract remains
`docs/specs/features/YC-0001-strict-otp-pin-authentication/spec.md` at backend
branch `codex/yc-0001-integration`, commit
`6b4d07292afaa4176828eb1c4e50ae141bdde9d4`.

This increment authorizes only the consumer login scope already listed above:
authoritative login-policy discovery, selection of the unchanged existing OTP
experience, private-PIN login through the existing RTK Query/authentication
state and routing boundaries, `LOGIN_METHOD_DISABLED` policy refetch, and
focused local unit/component tests. Permitted files, dependencies, mocked test
boundaries, secret-handling requirements, and explicit exclusions remain
exactly as recorded above. No dependency change is expected for this increment.

The owner decision authorizing this increment was supplied on 2026-12-05. It
does not approve the canonical specification or satisfy any formal SDD,
independent-review, verification, release, or production gate; every such gate
and all `OPEN-###` items remain Pending. This increment expires when the agent
stops for the required human VS Code diff review, and it authorizes no commit,
push, merge, deployment, CI/CD change, production access, real credential use,
new worktree, or scope expansion.

### Increment evidence at review checkpoint

- RED: the initial five-file focused command executed 17 tests; the unchanged
  OTP journey passed and 16 assertions failed at the missing policy, endpoint,
  PIN-input, form, and interceptor boundaries. A supplemental two-file RED
  executed eight tests; the OTP regression passed and seven assertions failed,
  including the missing disabled-mode callback and PIN loading behavior.
- GREEN: the final five-file focused command passed 19 of 19 tests. The first
  GREEN attempt exposed only test-harness mechanics (minimal matcher set,
  Vitest mock hoisting, and missing mock exports); no product expectation was
  weakened.
- Regression: `npm test` passed six files and 20 of 20 tests; `npx tsc
  --noEmit`, `npm run lint`, `npm run build`, and `git diff --check` passed.
  Lint and build retained the same seven pre-existing hook warnings in
  unrelated files.
- Scope: no dependencies, backend files, CI/CD, production data, credentials,
  temporary-PIN activation, or admin-PIN behavior changed. PIN values are held
  only in component state and the RTK Query request body; they are not logged
  or persisted.
- Review status: implementation authored; mandatory human VS Code diff review
  and all formal SDD, independent-review, release, and production gates remain
  Pending. No commit is authorized.

## Temporary-PIN verification and private-PIN activation increment — 2026-12-05

The YuvaCrix Repository Owner explicitly authorizes one bounded local,
non-production frontend implementation increment at baseline
`156294c98232c0c6bd7af3c204eaf122680c3ec0`, branch
`codex/yc-0001-frontend`, in
`/Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web`. The canonical backend
contract is the committed YC-0001 specification and implementation in
`/Users/jigarpariyar/Projects/yuvacrix-api`, branch
`codex/yc-0001-integration`, commit
`6b4d07292afaa4176828eb1c4e50ae141bdde9d4`.

This increment extends the prior consumer-login prototype only for these
canonical endpoints and behaviors:

- `POST /api/v1/auth/verify-temporary-pin` with normalized ten-digit mobile
  and six-ASCII-digit `temporaryPin`. On HTTP 200, accept
  `{ success: true, activationGrant, expiresInSeconds: 300 }`; the response is
  no-store/no-cache and contains no normal authentication cookies.
- Hold the activation grant in component-local memory only. Do not place it in
  Redux state, RTK Query retained mutation data, browser storage, URLs, logs,
  analytics, or test artifacts. Reset RTK mutation results after extracting
  needed response data. Clear the grant on reload, unmount/navigation away,
  success, or any activation failure.
- `POST /api/v1/auth/activate-pin` with
  `Authorization: Activation <base64url-grant>` and
  `{ privatePin: string }`. Mirror canonical `PIN_POLICY_V1` checks in the UI
  using the known mobile; the backend remains authoritative. Handle `201`
  `{ success: true, user }` and cookie-backed authentication only after server
  commit. Set credentials through the existing auth slice and route to `/mode`
  or `/on-boarding` using the existing profile-completion rule.
- Keep OTP UI and behavior unchanged. Offer activation only while the
  authoritative policy is PIN. On policy-disabled `403`, refetch policy and
  render only the newly authoritative mode. Never add OTP fallback while the
  current policy is PIN.
- Render generic `401` errors, a generic throttle state for `429`, dependency
  unavailable state for `503`, and restart guidance for an expired, replayed,
  or failed activation grant. Do not infer a retry delay or account state from
  unspecified headers or response fields.

Permitted changes are limited to the nearest relevant files under
`src/app/(login)/login/`, `src/store/api/authApi.ts`, the narrowly required
public-credential handling and tests around `src/store/api/baseApi.ts`,
`src/types/auth.ts`, focused component/API/interceptor tests, and this existing
authorization record. No new dependency is authorized or expected. The first
UI slice should keep verification and activation as steps in one mounted
component so the grant never has to cross a route or persistent store.

Tests use synthetic component fixtures and mocked RTK Query/network boundaries
only; they do not call either repository's backend, SMS providers, production
services, or real users. Verify masked input, canonical mobile/PIN validation,
PIN_POLICY_V1 accepted/rejected cases, request URL/method/body/headers,
cookie inclusion, generic error and throttling mapping, activation-grant
retention/cleanup, policy refetch, `setCredentials`, and both completion routes.
Preserve the existing OTP and PIN-login test suites. Local `npm test`,
TypeScript, lint, production build, and `git diff --check` are authorized.

The owner decision authorizing this exact increment was supplied on
2026-12-05. It does not approve the canonical specification or satisfy any
formal SDD, independent-review, verification, release, or production gate.
Independent Security, API, and Frontend approvals, every `OPEN-###` item, and
all formal gates remain Pending. The authorization expires when implementation
stops for human VS Code diff review or is revoked by the owner. It authorizes
no commit, push, merge, rebase, deployment, CI/CD change, production access,
real credential use, new worktree, or scope expansion. No backend files or
behavior may be changed.

### Increment evidence at review checkpoint

- RED: endpoint tests first failed because the temporary-PIN verification and
  activation RTK Query endpoints were absent (2 failures); public-credential
  interceptor tests then showed both 401 responses incorrectly initiated
  refresh (2 failures). The policy test rejected a known-valid PIN before the
  canonical policy helper existed; the PIN-login component test showed the
  activation entry point was absent; activation-flow tests initially failed
  while the component was a null stub.
- GREEN: final `npm test` passed 8 files and 44 tests. This includes the
  existing OTP/PIN login regression tests, endpoint request contracts,
  masked input and validation, grant reset/cleanup, generic errors/throttle,
  policy enforcement, session credential dispatch, and routing.
- Verification: `npx tsc --noEmit`, `npm run lint`, `npm run build`, and
  `git diff --check` passed. Lint and build reported the same seven existing
  `react-hooks/exhaustive-deps` warnings in unrelated files; no warning points
  to this increment.
- Scope: only the authorization record and focused login/API/type/test files
  are changed. No backend, dependency, CI/CD, production, or credential
  changes were made. The activation grant is held in component memory and the
  verification mutation result is reset after extraction; the grant is not
  persisted or placed in the URL, logs, or analytics.
- Review status: implementation is ready for mandatory human VS Code diff
  review. Independent Security, API, and Frontend approvals, all `OPEN-###`
  items, and all formal production gates remain Pending. No commit is
  authorized.

## Owner-selected consumer PIN journey — 2026-12-06

The Repository Owner selected the existing admin-provisioned activation
journey as the local prototype direction: an administrator in the separate
admin application provisions a temporary PIN for an existing account and
shares it out of band; the consumer enters it in this app to create a private
PIN; successful activation signs the consumer in; future sign-ins use the
private PIN; a consumer who forgot the PIN contacts an administrator for a
reset. OTP and PIN modes remain mutually exclusive. No admin interface is
included in `yuvacrix-web`.

For this bounded follow-up at frontend branch `codex/yc-0001-frontend`,
baseline `451c7c8030756be294402df752504247320937c1`, the owner authorizes the
forgot-PIN contact instruction in the existing consumer PIN login screen only.
No backend, API, OTP behavior, admin routes, account recovery, or other flow
changes are authorized. This records a local prototype decision only; all
OPEN items, independent approvals, and formal SDD/release/production gates
remain Pending. No commit is authorized.

## Owner-authorized PIN registration increment — 2026-12-06

The Repository Owner authorizes this bounded local, non-production consumer
registration increment at frontend branch `codex/yc-0001-frontend`, baseline
`84601413cbbafca45fbece452f4b5ba02d4e2dc9`. The backend contract source is
`yuvacrix-api` branch `codex/yc-0001-integration`, baseline
`1cdb009867ccc07c5397a30ef695d76055f5dab7`, with the owner-approved Proposed
revision 8 and `PA-YC-0001-PIN-REGISTRATION.md` recorded in that worktree.

Authorized behavior:

- In PIN mode, a new consumer can choose registration, enter a mobile number,
  verify an OTP sent only for registration, then set a private six-digit PIN.
- OTP verification returns a five-minute single-use registration grant, not a
  normal logged-in session. Hold it in component memory only; never persist it
  in Redux, retained RTK Query results, local/session storage, URL, logs,
  analytics, or test artifacts. Clear it on refresh, navigation, unmount,
  success, and failure.
- Submit registration completion with the grant in the canonical
  Authorization header and the private PIN in the body. Call `setCredentials`
  and navigate into the existing app only after successful backend completion.
- Keep existing OTP login behavior when policy is OTP. In PIN mode, existing
  OTP login remains unavailable; do not add OTP fallback for existing users.
  PIN login remains mobile plus private PIN. Forgotten PIN continues to direct
  the consumer to contact the administrator for reset.
- Preserve consumer-only routes and auth state. Do not add platform-admin
  login, admin PIN routes, or admin state to `yuvacrix-web`.

Permitted frontend files are limited to the nearest consumer login/register
components under `src/app/(login)/`, the existing `src/store/api/authApi.ts`,
only required auth request/response types and state integration, focused tests,
and architecture/testing documentation where the implementation changes a
documented pattern. No new dependency or unrelated refactor is authorized.

Tests use synthetic fixtures and mocked RTK Query/network boundaries only.
Verify mode boundaries, OTP verification, grant memory/cleanup, PIN policy,
completion success/errors, auth-state isolation, routing, and existing OTP/PIN
login regressions. `npm test`, TypeScript, lint, build, and `git diff --check`
are authorized. No real SMS, credentials, users, production access, backend
edits from this worktree, CI/CD, commit, push, merge, deployment, or new
worktree is authorized.

This local owner authorization does not approve formal revision 8 or any
Requirements, Technical Design, independent Security/API/Frontend, Verification,
Release, or production gate. All OPEN items remain Pending or partially open.
Stop at human VS Code diff review; no commit is authorized.

## Owner-authorized direct PIN registration and simplified login increment — 2026-12-15

On 2026-12-15, the Repository Owner explicitly authorized updating this local
non-production prototype at `codex/yc-0001-frontend`
(`/Users/jigarpariyar/Desktop/YUVACRIX/yuvacrix-web`), referencing `yuvacrix-api`
branch `codex/yc-0001-integration` (`spec.md` Proposed revision 9, commits
`473caf2`, `ff0dee3`, and the enumeration-oracle follow-up):

- In PIN mode, registration prompts for mobile number and private six-digit PIN,
  then confirms the private PIN client-side before calling
  `POST /api/v1/auth/register/complete` with `{ mobile, privatePin }` (no OTP
  verification or registration grant). Remove registration OTP calls from
  `authApi.ts` and `PinRegistrationFlow.tsx`.
- Keep consumer login to mobile + private PIN (`POST /api/v1/auth/login-pin`),
  keep the forgot-PIN instruction directing the user to contact an
  administrator, and remove the `"Activate with temporary PIN"` button/entry
  point from `PinLoginForm.tsx` (leaving backend admin/activation endpoints
  intact).
- Permitted files for this increment include `src/app/(login)/login/`,
  `src/store/api/authApi.ts`, `src/store/api/baseApi.ts`,
  `src/store/index.ts`, `src/store/sanitizeDevToolsAction.ts`,
  `src/types/auth.ts`, focused tests, and `docs/ai-context/`. Keep PIN values
  in component memory only (cleared on submit/error/cancel and redacted from
  Redux DevTools), preserve existing OTP mode when policy is `OTP`, and add no
  admin UI or routes.
- All formal SDD gates, independent reviews, and `OPEN` items remain Pending.
  Explicit owner authorization is required before any commit or push to `main`.
