# AGENTS.md — YuvaCrix Web

**YuvaCrix** (`yuvacrix-web`) is a mobile-first cricket scoring and tournament platform built with **Next.js 14 App Router**, **React 18**, **Redux Toolkit + RTK Query**, **Tailwind v4**, and **TypeScript (strict)**.

## Critical rule

All server data must flow through **RTK Query** in `src/store/api/` (`baseApi.injectEndpoints`). Do not add raw `fetch`, `axios`, React Query, SWR, or Next.js API route handlers. The backend is an external REST API configured via `NEXT_PUBLIC_API_URL`.

## Where to read more

Full architecture documentation for AI agents and contributors:

**[/docs/ai-context/00-START-HERE.md](./docs/ai-context/00-START-HERE.md)**

That index covers routing, state, components, API patterns, testing gaps, and step-by-step workflows. Update those docs in the same PR when architecture changes.

## Quick commands

```bash
npm run dev      # local development
npm test         # Vitest unit/component tests
npm run lint     # ESLint (next/core-web-vitals)
npm run build    # production build + type check
```

Vitest uses jsdom and Testing Library for local unit/component tests. Tests must
mock server boundaries and never call production services or use real secrets.

## Spec-Driven Development

Canonical cross-repository feature specifications and governance live in
`yuvacrix-api/docs/specs/`. For a major feature that affects business behavior,
a public contract, data, authorization, compatibility, release safety, or more
than one YuvaCrix repository, read the canonical governance and the feature's
approved specification before planning or editing.

1. A proposal, draft specification, issue comment, or agent recommendation is
   not approval. Implementation starts only when the applicable human approvals
   are recorded and the ticket links the approved specification using a GitHub
   URL containing the full commit SHA.
2. Preserve permanent `BR-###`, `AC-###`, and `TS-###` identifiers. The Web
   ticket and pull request must list the identifiers they own, and every owned
   acceptance criterion must map to at least one test scenario in the canonical
   specification.
3. Follow the approved API contract. Web types, RTK Query endpoints, UI state,
   errors, loading behavior, and compatibility must not invent or silently
   reinterpret backend behavior.
4. Record unresolved requirements as open questions or assumptions. Stop when
   an unresolved item affects business rules, acceptance behavior, API,
   authorization, data, security, compatibility, rollout, or rollback.
5. Routine defect fixes that restore existing intended behavior without
   changing public contracts, authorization, data schemas, or business
   invariants may use the canonical governance's defect exemption. They still
   require a scoped issue or pull request description, evidence of the existing
   intent, and appropriate regression verification.
6. Behavior-changing discoveries return to the canonical specification for
   revision and human reapproval before affected implementation continues.
7. The implementation agent reports exact changed files, verification results,
   exclusions, deviations, and remaining risks. It cannot approve its own
   specification, implementation, assumptions, or release.
8. Independent review must be performed by a human or a separate reviewer that
   did not author the implementation. It verifies the approved revision, scope,
   architecture, contracts, traceability, evidence, and unresolved items.

These rules supplement rather than replace the RTK Query, App Router, state,
styling, testing, and documentation rules above and in `docs/ai-context/`.

### Local non-production prototypes

The YuvaCrix Repository Owner may authorize a bounded local, non-production
prototype before the formal production-delivery gates are complete. Before
prototype code or test work begins, the authorization must be recorded in a
dated Markdown file under `docs/prototype-authorizations/` and identify:

- the owner and approving role;
- the exact repository, worktree, branch, and baseline commit;
- the canonical backend contract location and commit;
- the bounded scope, permitted file and dependency changes, and exclusions;
- mocked or isolated local test boundaries with no production data or secrets;
- the required human VS Code diff review before any commit checkpoint;
- completion, expiry, and revocation conditions; and
- that the prototype satisfies no formal specification, verification, release,
  or production gate.

A prototype authorization permits only the operations it names. It never
authorizes a commit, push, merge, deployment, CI/CD change, production access,
real credential use, or unrecorded scope expansion. Production delivery remains
subject to every Spec-Driven Development requirement above.
