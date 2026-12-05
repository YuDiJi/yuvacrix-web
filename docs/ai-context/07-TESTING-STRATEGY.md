# Testing Strategy

## Current State

Vitest is configured for local unit and component tests with jsdom, React
Testing Library, and user-event. The initial smoke test proves React rendering
and browser-style interaction; it is test-harness evidence, not feature
coverage.

- Config: `vitest.config.mts`
- Shared cleanup: `test/setup.ts`
- Harness smoke test: `test/test-harness.smoke.test.tsx`
- No Playwright, Cypress, coverage service, or CI test workflow is configured.

## What Runs Today

| Check | Command | Config |
|-------|---------|--------|
| ESLint | `npm run lint` | `.eslintrc.json` → `next/core-web-vitals` |
| TypeScript | `npx tsc --noEmit` | `tsconfig.json` strict mode — **no npm script** |
| Build | `npm run build` | Implicit type-check via Next.js build |
| Unit/component tests | `npm test` | `vitest.config.mts` → jsdom + `test/setup.ts` |

No CI pipeline (`.github/workflows/` not present).

## Coverage by Area (honest assessment)

| Area | Coverage |
|------|----------|
| Consumer auth / login | Existing OTP and PIN login/activation component tests |
| Admin PIN prototype | Focused mocked UI/API tests under `src/app/admin/` and `src/store/api/adminApi*.test.ts`; no live backend/browser evidence |
| Match creation wizard | None |
| Live scoring | None |
| Components | Harness only; no product component behavior yet |
| Redux store / API layer | None |
| E2E flows | None |

Most product behavior remains lightly covered. The admin PIN prototype has
focused mocked component and RTK Query contract coverage only; this does not
replace live disposable-browser or formal verification evidence.

## Convention for New Tests

1. Use Vitest for deterministic unit/component behavior and Testing Library for
   user-visible component interaction.
2. Co-locate focused product tests beside the owning component/module unless a
   feature has a clearer local test folder. Keep harness-wide setup under
   `test/`.
3. Mock RTK Query boundaries; never call `NEXT_PUBLIC_API_URL`, real users, SMS,
   or production services from unit/component tests.
4. Do not use real credentials or commit environment values. Secret values must
   not enter logs, snapshots, URLs, analytics, or persistent browser storage.
5. Run focused tests first, then `npm test`, `npm run lint`,
   `npx tsc --noEmit`, and `npm run build`.

## Pre-PR Manual Test Checklist (inferred from features)

Until affected flows have automated coverage, manually verify:

- [ ] OTP login and redirect
- [ ] Team selection / create team / add player
- [ ] Match creation form submission
- [ ] Toss and lineup flows
- [ ] Start innings
- [ ] Record ball types (runs, wide, no-ball, bye, leg-bye, wicket/out)
- [ ] Undo last ball
- [ ] Mobile layout (430px frame) and bottom nav visibility

## Known Gaps

- Only the harness itself is automated; product regressions are still caught
  manually until focused tests are added.
- The `add-tournaments-series` placeholder route has no implementation or tests.
