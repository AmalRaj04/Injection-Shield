# Progress — Injection Shield

**Current phase:** Phase 5 — IN PROGRESS (backend only; UI Kit frontend kept minimal, it is replaced in Phase 6)
**Deadline:** 2026-12-22 12:00 PST
**Plan version:** v1.1 (see `UPGRADE-v1.1.md`)

Status values: `NOT STARTED` · `IN PROGRESS` · `REVIEW` · `DONE`

| Phase | Name | Target dates | Read before starting | Status |
| --- | --- | --- | --- | --- |
| 0 | Scaffold + platform verification | Dec 5–6 | SPEC §2, §3, §16 | DONE |
| 1 | Detection engine | Dec 7–9 | SPEC §4, §5, §14.1 | DONE |
| 2 | Corpus + measurement | Dec 9 | SPEC §14.2, §14.3 | DONE |
| 3 | Storage + Jira client | Dec 10 | SPEC §7.8, §8, §10 | DONE |
| 4 | Event pipeline | Dec 10–11 | SPEC §7.1–§7.6, §9.1–§9.3 | DONE |
| 5 | Panel backend + restore | Dec 7–8 | SPEC §7.7, §11.1, §11.2 | IN PROGRESS |
| 5.5 | Upgrade verification | Dec 8 | UPGRADE §0–§1, §4 | NOT STARTED |
| 6 | Custom UI foundation + X-ray issue panel + queue field | Dec 8–10 | UPGRADE U-1, U-2, U-3, U-4 | NOT STARTED |
| 7 | Admin dashboard + Get started + Demo kit v1.1 (Custom UI) | Dec 10–12 | UPGRADE U-2, U-11; SPEC §9.4, §10, §11.3 | NOT STARTED |
| 8 | Rovo action + skill + MCP tools + Shield Analyst | Dec 12–13 | UPGRADE U-5, U-6, U-7 | NOT STARTED |
| 9 | Attachments + final measurement + Marketplace submission | Dec 14–16 | SPEC §6, §7.5, §14.3; UPGRADE U-11 | NOT STARTED |
| 10 | Contamination trace | Dec 16–17 | UPGRADE U-8 | NOT STARTED |
| 11 | Engineering signals, hardening, P1 extras, AI second opinion | Dec 17–19 | UPGRADE U-9, U-10; SPEC §7.9, §7.10, §15 | NOT STARTED |
| 12 | Release: prod deploy, hosted demo site, README | Dec 19 | SPEC §18; UPGRADE U-11 | NOT STARTED |
| 13 | Video + Devpost submission (done by me) | Dec 20–21 | PRD §12 + U-1 messaging | NOT STARTED |

> Adjust the DONE markers above to match reality before the next session.

---

## Phase 5 — Panel backend + restore (finish, then gate)

- [ ] 5.1 `panelStatus` (native lozenge)
- [ ] 5.2 `panelResolver` (`getIssueView`, `getSourceDetail`, `restoreSource`, `confirmSource`) with server-side auth
- [ ] 5.3 Restore + confirm jobs on the per-issue queue
- [ ] 5.4 Minimal UI Kit panel only to exercise resolvers (no styling)
- [ ] 5.5 Verified: AC-9, AC-10

## Phase 5.5 — Upgrade verification

- [ ] V-15 app field value API · V-16 queue column
- [ ] V-17 bridge opens Rovo chat with agent
- [ ] V-18 `rovo:skill` syntax · V-19 `app.rovo` metadata
- [ ] V-20 Teamwork Graph persisted query · V-21 Jira + Confluence install
- [ ] V-22 `@forge/llm` · V-23 Rovo detection · V-24 create JSM project
- [ ] End-to-end MCP check: a minimal `rovo:mcp` tool called from Claude
- [ ] Custom UI hello-world deployed in issue context with `view.theme.enable()` and tokens (light + dark)
- [ ] Results and decisions in `docs/verification.md`

**Exit:** every V-15…V-24 row has a decision; fallbacks chosen where needed.

## Phase 6 — Custom UI foundation + X-ray issue panel + queue field

- [ ] 6.1 `static/` Vite workspace, shared component package, tokens, theming, ESLint `react/no-danger`, bundle budget check
- [ ] 6.2 Engine `toXray` + tests (all segment kinds, adversarial input)
- [ ] 6.3 `getSourceDetail` v1.1 contract (people/AI views before/after, timeline)
- [ ] 6.4 Issue panel: threat card, timeline, source selector, X-ray split view, findings, actions, all states
- [ ] 6.5 Shield status custom field + set value in `applyOutcome` (or fallback)
- [ ] 6.6 Component tests; axe check; light/dark screenshots in `docs/screenshots/`
- [ ] 6.7 Verified: AC-U2-1…4 (panel), AC-U3-1…3, AC-U4-1…2

## Phase 7 — Admin dashboard + Get started + Demo kit v1.1

- [ ] 7.1 Admin Custom UI: Overview (stats, trend, techniques, targeted projects, feed, protection status)
- [ ] 7.2 Detections, Settings (grouped cards), Audit, How detection works
- [ ] 7.3 `getCapabilities` + Get started progress tracker (projects, demo, gate + queue, MCP steps)
- [ ] 7.4 Demo kit v1.1 (tickets A–E, issue link for E)
- [ ] 7.5 Remove remaining UI Kit frontends
- [ ] 7.6 Verified: AC-11, AC-12, AC-U2-1…4 (admin + Get started)

## Phase 8 — Rovo + MCP

- [ ] 8.1 `shield-check-ticket` action (auth, input validation, on-demand scan, safe content, no payloads)
- [ ] 8.2 `rovo:skill` + SKILL.md (or fallback)
- [ ] 8.3 `rovo:mcp` server: `shield-safe-get-ticket`, `shield-scan-text`, `shield-check-ticket`
- [ ] 8.4 Shield Analyst agent: prompt resource, stats/list/explain actions with authorization
- [ ] 8.5 Panel "Ask Shield Analyst" (or fallback)
- [ ] 8.6 Tests: action handlers (auth, hallucinated keys, payload never returned, size limits)
- [ ] 8.7 Verified: AC-U5-1…3, AC-U6-1…4, AC-U7-1…3 (Claude via MCP on dev site)

## Phase 9 — Attachments + final measurement + Marketplace

- [ ] 9.1 Extractors: text, PDF, DOCX, HTML
- [ ] 9.2 `processAttachment`; X-ray support for attachment findings
- [ ] 9.3 Verified: AC-8
- [ ] 9.4 Final measurement meets PRD §3.3; RULESET_VERSION frozen (AC-14)
- [ ] 9.5 Production deploy + Marketplace listing **submitted by Dec 16** (screenshots from Custom UI)

## Phase 10 — Contamination trace

- [ ] 10.1 Engine fingerprints + tests
- [ ] 10.2 Discovery: TWG persisted query (or fallback), Jira links, remote links, JQL, CQL (if V-21)
- [ ] 10.3 Verification + `contamination-link` entity
- [ ] 10.4 Clean copy (propagation trust) / flag-only paths
- [ ] 10.5 Panel spread map + threat card count
- [ ] 10.6 Verified: AC-U8-1…3

## Phase 11 — Engineering signals, hardening, P1, AI second opinion

- [ ] 11.1 `docs/architecture.md`, `docs/detection.md`, `docs/threat-model.md`
- [ ] 11.2 CI: CodeQL, coverage badge, husky/lint-staged, knip
- [ ] 11.3 Security checklist SPEC §15 complete
- [ ] 11.4 P1: backfill, CSV export, retention + cleanup, custom fields, agent scanning, EML (in this order; stop when time runs out)
- [ ] 11.5 U-9 AI second opinion (if V-22 passed) + measurement with/without

## Phase 12 — Release

- [ ] 12.1 Production deploy; install link tested on a fresh site (AC-15)
- [ ] 12.2 Hosted demo site seeded; MCP enabled; reset script
- [ ] 12.3 README (badges, install, Get started, gate, MCP setup, limits, privacy), U-1 messaging check across all copy
- [ ] 12.4 Bonus write-ups drafted: Marketplace, Rovo, MCP, Teamwork Graph

---

## Decisions

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-05 | Docs PRD v1.0 and SPEC v1.0 adopted | Baseline |
| 2026-12-07 | Upgrade v1.1 adopted after Phase 5 backend; Custom UI replaces UI Kit | Close gaps found against Codegeist 2025 winners without reducing depth |

## Open issues

| Date | Issue | Phase to handle |
| --- | --- | --- |
