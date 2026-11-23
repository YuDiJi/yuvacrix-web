## Specification authority

- Ticket:
- Approved immutable specification URL and revision, or defect-exemption reason:
- Owned `BR-###`, `AC-###`, and `TS-###` identifiers:

The specification URL must contain the full approved commit SHA. For a routine
defect exemption, link evidence of the existing intended behavior and describe
the regression being restored.

## Scope

- Current behavior:
- Intended behavior:
- In scope:
- Out of scope:
- API or compatibility impact:

## Verification

- [ ] `npm run lint`
- [ ] `npx tsc --noEmit`
- [ ] `npm run build`
- [ ] Owned test scenarios or proportionate regression checks completed
- [ ] Manual affected-flow and mobile-layout checks recorded where automation is absent
- [ ] Blocked or skipped checks are identified with reasons

Commands, results, and evidence:

## Review checklist

- [ ] Server data continues to use RTK Query in `src/store/api/`
- [ ] No raw `fetch`, axios, React Query, SWR, or Next.js API route was introduced
- [ ] Approved API behavior was not invented or silently reinterpreted
- [ ] No blocking open question or unapproved material assumption remains
- [ ] Architecture documentation was updated when routes, state, API modules, or patterns changed
- [ ] No secrets or environment values are included
- [ ] Rollout, monitoring, rollback, and remaining risks are reported when applicable
- [ ] Independent reviewer did not author this implementation
