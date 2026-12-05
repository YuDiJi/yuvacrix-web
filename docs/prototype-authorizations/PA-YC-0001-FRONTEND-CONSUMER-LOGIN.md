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

- temporary-PIN verification or activation UI;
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
