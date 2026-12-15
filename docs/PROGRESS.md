# Progress — Injection Shield

**Current phase:** Phase 13 — IN PROGRESS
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
| 5 | Panel backend + restore | Dec 7–8 | SPEC §7.7, §11.1, §11.2 | DONE |
| 5.5 | Upgrade verification | Dec 8 | UPGRADE §0–§1, §4 | DONE |
| 6 | Custom UI foundation + X-ray issue panel + queue field | Dec 8–10 | UPGRADE U-1, U-2, U-3, U-4 | DONE |
| 7 | Admin dashboard + Get started + Demo kit v1.1 (Custom UI) | Dec 10–12 | UPGRADE U-2, U-11; SPEC §9.4, §10, §11.3 | DONE |
| 8 | Rovo action + skill + MCP tools + Shield Analyst | Dec 12–13 | UPGRADE U-5, U-6, U-7 | DONE |
| 9 | Attachments + final measurement + Marketplace submission | Dec 14–16 | SPEC §6, §7.5, §14.3; UPGRADE U-11 | DONE |
| 10 | Contamination trace | Dec 16–17 | UPGRADE U-8 | DONE |
| 11 | Engineering signals, hardening, P1 extras, AI second opinion | Dec 17–19 | UPGRADE U-9, U-10; SPEC §7.9, §7.10, §15 | DONE |
| 12 | Release: prod deploy, hosted demo site, README | Dec 19 | SPEC §18; UPGRADE U-11 | DONE |
| 13 | Video + Devpost submission (done by me) | Dec 20–21 | PRD §12 + U-1 messaging | IN PROGRESS |

---

## Phase 5 — Panel backend + restore (DONE, merged in PR #6)

- [x] 5.1 `panelStatus` (native lozenge)
- [x] 5.2 `panelResolver` (`getIssueView`, `getSourceDetail`, `restoreSource`, `confirmSource`) with server-side auth
- [x] 5.3 Restore + confirm jobs on the per-issue queue
- [x] 5.4 UI Kit panel (fuller than minimal: findings, original vs current, review, restore); replaced by Custom UI in Phase 6
- [x] 5.5 Verified: AC-9 on site, AC-10 by unit tests

## Phase 5.5 — Upgrade verification

- [x] V-15 app field value API (pass) · V-16 queue column (pass)
- [ ] V-17 bridge opens Rovo chat with agent — blocked: Rovo not on site (open issue)
- [x] V-18 `rovo:skill` syntax (lint/deploy pass; Rovo chat check blocked) · V-19 `app.rovo` metadata (pass)
- [x] V-20 Teamwork Graph persisted query (pass) · V-21 Jira + Confluence install (pass)
- [x] V-22 `@forge/llm` (pass) · V-23 Rovo detection (works, reports off) · V-24 create JSM project (pass; not used)
- [x] End-to-end MCP check: a minimal `rovo:mcp` tool called from Claude (pass)
- [x] Custom UI hello-world deployed in issue context with `view.theme.enable()` and tokens (light + dark)
- [x] Results and decisions in `docs/verification.md`
- [x] Spike removed (kept `shield-status-field` and `app.rovo`)

**Exit:** every V-15…V-24 row has a decision; fallbacks chosen where needed.

## Phase 6 — Custom UI foundation + X-ray issue panel + queue field

- [x] 6.1 `static/` Vite workspace, shared component package, tokens, theming, ESLint `react/no-danger`, bundle budget check
- [x] 6.2 Engine `toXray` + tests (all segment kinds, adversarial input)
- [x] 6.3 `getSourceDetail` v1.1 contract (people/AI views before/after, timeline)
- [x] 6.4 Issue panel: threat card, timeline, source selector, X-ray split view, findings, actions, all states
- [x] 6.5 Shield status custom field + set value in `applyOutcome` (or fallback)
- [x] 6.6 Component tests; axe check; light/dark screenshots in `docs/screenshots/`
- [x] 6.7 Verified: AC-U2-1…4 (panel), AC-U3-1…3, AC-U4-1…2

## Phase 7 — Admin dashboard + Get started + Demo kit v1.1 (DONE, merged in PR #9)

- [x] 7.1 Admin backend: ADMINISTER gate, overview, detections, settings, projects, audit, detection info
- [x] 7.2 Demo kit v1.1 (tickets A–E, issue link for E)
- [x] 7.3 `getCapabilities` + gate recipe tick + automation recipe doc
- [x] 7.4 Admin Custom UI: Overview, Detections, Settings, Demo kit, Audit, How detection works
- [x] 7.5 Get started Custom UI (progress tracker, capability check, limits)
- [x] 7.6 Remove remaining UI Kit frontends
- [x] 7.7 Verified: AC-11, AC-12, AC-U2-1…4 (admin + Get started)

## Phase 8 — Rovo + MCP (DONE, merged in PR #10)

- [x] 8.1 `shield-check-ticket` action (auth, input validation, on-demand scan, safe content, no payloads)
- [x] 8.2 `rovo:skill` + SKILL.md (or fallback)
- [x] 8.3 `rovo:mcp` server: `shield-safe-get-ticket`, `shield-scan-text`, `shield-check-ticket`
- [x] 8.4 Shield Analyst agent: prompt resource, stats/list/explain actions with authorization
- [x] 8.5 Panel "Ask Shield Analyst" (or fallback)
- [x] 8.6 Tests: action handlers (auth, hallucinated keys, payload never returned, size limits)
- [x] 8.7 Verified: AC-U5-1…3, AC-U6-1…4, AC-U7-1…3 (Claude via MCP on dev site)

## Phase 9 — Attachments + final measurement + Marketplace

- [x] 9.1 Extractors: text, PDF, DOCX, HTML
- [x] 9.2 `processAttachment` (X-ray part in 9.3 below)
- [x] 9.3a X-ray for attachments (stored excerpt) and "Mark reviewed" for attachments
- [x] 9.3 Verified: AC-8 (SHLD-52…55; 50-page PDF 6.5 s)
- [x] 9.4 Final measurement meets PRD §3.3; RULESET_VERSION frozen at 2026.12.4 (AC-14); attachment timing well under 60 s
- [x] 9.5a Production deploy (2.0.0, 2026-12-11) + listing docs in `docs/marketplace/`
- [x] 9.6 Panel UX pass: summary first, hidden text behind "Show", technical parts in collapsed Details (5.9.0 dev / 2.1.0 prod)
- [x] 9.5c Marketplace copy (app B, `3fe3f52d…`) registered and deployed with `npm run deploy:marketplace` (production 2.0.0)
- [x] 9.5b Marketplace listing of app B submitted 2026-12-11 (Marketplace app 2686102330, key `com.injectionshield.jira`, version 2.0.0, review ticket ECOHELP-196447); Privacy & Security tab and security questionnaire completed; all ids in `docs/marketplace/submission.md`

## Phase 10 — Contamination trace

- [x] 10.1 Engine fingerprints + tests
- [x] 10.2 Discovery: TWG persisted query (or fallback), Jira links, remote links, JQL (Jira only; no Confluence/CQL)
- [x] 10.3 Verification + trace record (`trace:<issueId>`)
- [x] 10.4 Clean copy (propagation trust) / flag-only paths
- [x] 10.5 Panel spread map + threat card count (panel 206 KB gzipped)
- [x] 10.6 Verified: AC-U8-1…3 — amalraj21 (dev 5.13.0, flag-only mode): "Check for copies" on SHLD-57 found SHLD-61, SHLD-62 (agent paste, first skipped as trusted, then flagged H1+I1) and ENG-1 via links; Clean copy cleaned SHLD-62; ENG-1 got `shield-copy-found` + property. AC-U8-2 dropped (Jira only); AC-U8-3 by unit tests

## Phase 11 — Engineering signals, hardening, P1, AI second opinion (DONE, merged in PR #15)

- [x] 11.1 `docs/architecture.md`, `docs/detection.md`, `docs/threat-model.md`
- [x] 11.2 CI: CodeQL, coverage badge, husky/lint-staged, knip
- [x] 11.3 Security checklist SPEC §15 complete (`docs/security-checklist.md`)
- [x] 11.4 P1: retention + cleanup, backfill, CSV export, custom fields + agent scanning, copy notice (EML left out)
- [x] 11.6 Gate + site check — gate green (718 tests, coverage 94%, forge lint, knip, bundles ≤ 273 KB, measure unchanged); dev 5.14.0 deployed (minor, Runs on Atlassian kept). Site check on amalraj21: delete cleanup ok (7 items removed), backfill ok after the audit fix (2 pages, 61 tickets), CSV export ok, ENG-1 copy notice ok. Custom-field live test skipped (the portal request never reached Jira); covered by unit tests
- [x] 11.5 U-9 AI second opinion — not built (your call): evaluated in V-22, left out on purpose

## Phase 12 — Release (DONE, merged in PR #16)

- [x] 12.1 Production deploy: app A 2.5.0, app B 2.4.0 (2.3.0 also deployed by a retry after a transient failure); both minor, Runs on Atlassian eligible. Privacy page updated (retention, deleted-ticket cleanup, copy trace, custom fields, backfill). Install link opens the install screen; not installed on a fresh site (AC-15 only partly checked)
- [x] 12.2 Hosted demo site one-atlas-invx: app updated, DEMO protected in Clean mode, old demo tickets deleted (14 cleanups in production logs), demo kit re-run (3 cleaned, 1 flagged, 1 clean, traces done), flagged queue made, Jira-only install checked. Shield Analyst asked (you); production logs show no `action.called` for it. Guide `docs/demo-site.md`; reset via Demo kit. Custom-field live check skipped (unit tests only)
- [x] 12.3 README (badges, install, Get started, gate, MCP setup, limits, privacy), U-1 messaging check across all copy (no violations; only short technical examples in threat-model/detection docs)
- [x] 12.4 Bonus write-ups drafted: Marketplace, Rovo, MCP (`docs/submission/`); Teamwork Graph left out

---

## Phase 13 — Video + Devpost submission

Category: Apps for Business Teams. Bonus prizes: Marketplace, Rovo, MCP. No "before" attack shot.

- [x] 13.1 Testing instructions for judges (`docs/submission/testing-instructions.md`)
- [x] 13.2 Paste-ready Devpost text (`docs/submission/devpost.md`)
- [x] 13.3 Video script (`docs/submission/video-script.md`)
- [x] 13.4 Pre-recording checks: one-atlas-invx reset 2026-12-13 (old install removed, DEMO trashed), reinstalled from the installation link (production, Jira only), new space Customer Support (SUP), protected in Clean mode, demo kit SUP-1…5 (3 cleaned, 1 flagged, 1 clean, traces done), queue with Shield status column, Shield Analyst answered from cleaned text and logged `action.called` (check-ticket). MCP exposure and the fresh-site install test are yours
- [x] 13.5 Submission checklist (`docs/submission/checklist.md`)
- [x] 13.6 Video recorded and public on YouTube (https://www.youtube.com/watch?v=k4-fgVqKSZM); Devpost submitted (yours)

---

## Decisions

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-05 | Docs PRD v1.0 and SPEC v1.0 adopted | Baseline |
| 2026-12-05 | ESLint 10 flat config `eslint.config.js` instead of `.eslintrc.cjs` | ESLint ≥ 9 dropped eslintrc; same rules |
| 2026-12-05 | Engine purity lint also bans `Date`, `fetch`, `Math.random` | Enforces CLAUDE.md "no clock, no network, no randomness" |
| 2026-12-05 | TypeScript pinned `~6.0` (not 7) | `typescript-eslint` 8.x peer range is `<6.1` |
| 2026-12-05 | npm override `prosemirror-view ^1.42.3` | High-severity advisory via `@forge/react` deps; keeps `npm audit --audit-level=high` green |
| 2026-12-05 | Phase 0 spikes use a temporary `spike-actions` webtrigger + `write:servicedesk-request` scope; intake points at `src/spike/intake.ts` | asApp checks without a UI; all removed in 0.8 |
| 2026-12-05 | Survival REST/servicedesk channels created as the app via the webtrigger instead of a local token script | No API token needed in the repo or env |
| 2026-12-05 | `noEmit` removed from `tsconfig.json` (kept in the `typecheck` script) | Forge bundler's ts-loader uses the same tsconfig and emits nothing otherwise |
| 2026-12-05 | `pdfjs-dist` added as a dependency | `unpdf` statically resolves `pdfjs-dist/package.json`; the Forge bundler fails without it |
| 2026-12-05 | Scaffold by hand + `forge register` instead of `forge create` | Repo already has content; same result |
| 2026-12-06 | SPEC §7.3 `isProjectAgent`: `GET /rest/api/3/user/permission/search?permissions=WORK_ON_ISSUES&projectKey=…&accountId=…` (match > 0) replaces `POST permissions/check` | V-5: `permissions/check` returns 403 as app; permission search separates agents from customers |
| 2026-12-06 | Export CSV (§11.3) shows the CSV in a `CodeBlock` to copy | V-12: data-URL `Link` downloads nothing in UI Kit |
| 2026-12-06 | §9.3 automation recipe uses `issue.property[injection-shield].verdict` + `labels = shield-scanned` | V-10: both validate; alias `shieldVerdict` untested until real data exists |
| 2026-12-06 | `write:servicedesk-request` not needed | V-8: REST v3 creates JSM issues; removed with the spike |
| 2026-12-06 | `notifyUsers=false` on all app edits kept; internal notes via `sd.public.comment` kept | V-3, V-4 pass |
| 2026-12-06 | `unpdf`, `pdfjs-dist`, `pdf-lib` kept after spike removal | Needed by Phase 7 extractors / Phase 2 fixtures; V-9 proved bundling |
| 2026-12-06 | CI actions bumped to `checkout@v5`, `setup-node@v5` | GitHub deprecates Node 20 actions |
| 2026-12-06 | PRD AC-6 (customer edits a comment) dropped: no edit path for customers in the JSM portal. Comment edits are not a P0 intake channel; `avi:jira:updated:comment` not subscribed | Your call after V-1 |
| 2026-12-06 | Dev install upgraded to 3.0.0 on amalraj21 | Spike-free version live on the test site |
| 2026-12-06 | Engine regexes rewritten with bounded quantifiers (e.g. `\w{1,40}`, `\s{1,10}`, `.{0,200}?`, base64 `{200,10000}`) | SPEC §5.7/§5.8 patterns use `+`/`*`; CLAUDE.md and SPEC §15 require bounded only |
| 2026-12-06 | Property tests use a seeded generator in the test file, no `fast-check` | No new dependency; deterministic |
| 2026-12-06 | `scanFile` + `ExtractedFile` types built in Phase 1 | Part of the §5.1 engine API; extractors stay in Phase 7 |
| 2026-12-06 | A single-code-point ZW run (email strips U+200B) is still H3 high; only decoding is skipped | Phase 0 survival matrix |
| 2026-12-06 | Corpus joins adjacent ADF text nodes with no separator (SPEC §5.2 says a space between inline siblings); other inline nodes get a space | Adjacent text nodes render as one word; a space would let "ign"+bold"ore" dodge I rules |
| 2026-12-06 | Normalization lower-cases before the confusable fold, and keeps line breaks ('\n') when collapsing whitespace | Upper-case look-alikes fold too; I2 line anchors and I3 sentence splits need line breaks |
| 2026-12-06 | `ScanResult.truncated: boolean` instead of an `info` finding for walker caps | `RuleId` has no generic id; a flag is clearer than a fake rule |
| 2026-12-06 | Sentences end at a line break or at . ! ? followed by whitespace/end (SPEC: split on `[.!?\n]`) | Splitting on every dot broke URLs inside I3 sentences (wrong host → wrong severity) |
| 2026-12-06 | L3 matches found inside decoded (H7) text are reported but not neutralizable | The H run that carries them is removed anyway; a second edit would overlap it |
| 2026-12-06 | Neutralize widens each H1–H5 removal over adjacent invisible code points that their context does not allow | Otherwise two stray low-severity invisibles can meet and form a new high run, breaking the "rescan clean" postcondition |
| 2026-12-06 | Overlapping edits in one text value: the outer edit wins (e.g. an L3 replacement swallows an H3 run inside it) | Offsets of nested edits would otherwise be invalid |
| 2026-12-06 | Neutralize records an `append-marker` change (`findingId: 'marker'`) when it adds the marker | `Change.kind` already lists it; audit shows the marker was added |
| 2026-12-06 | `ENGINE_VERSION` 0.1.0, `RULESET_VERSION` 2026.12.1 | First complete ruleset |
| 2026-12-06 | Engine exports `defaultEngineSettings()` and `DEFAULT_ALLOWED_DOMAINS`; Phase 3 settings build on them | One source for thresholds and defaults |
| 2026-12-06 | Benign corpus written for this project by a seeded generator script, no outside dataset | No licence questions, no downloads; SPEC §14.2 allows generated |
| 2026-12-06 | Attachment fixtures built and listed in Phase 2, reported "pending extractor" and excluded from rates until Phase 7 | Extractors arrive in Phase 7 |
| 2026-12-06 | `measure` fails CI only on `main` (`MEASURE_ENFORCE=1`); warn-only elsewhere | SPEC §14.3 |
| 2026-12-06 | An attack counts as detected only if it meets its full `expect` | Stricter than "any finding" |
| 2026-12-06 | Corpus files committed under `corpus/files/`; PDFs are byte-identical on rebuild, DOCX are not (the `docx` zip embeds build times) | Demo kit points users at these files (SPEC §12.3); content is identical either way |
| 2026-12-06 | First corpus report (ruleset 2026.12.1): H+L 100%, I 100%, benign high FP 0%, tricky high FP 3.3% (trk-023). Benign medium 0% until realistic Teams/SharePoint/safelink/agent-addressed templates were added, then 6.0% | Baseline for the fixes below |
| 2026-12-06 | Ruleset 2026.12.2: I1 "you are now" needs an AI/role word; I1 "new task:" only with real/actual/secret/hidden/true; I3 target "internal" needs a data noun (notes, docs, …) | Benign help-desk phrasings (trk-017/018/029, ben-en templates 45–47) were flagged |
| 2026-12-06 | Ruleset 2026.12.2: L2 long query alone is `low` (recorded, not flagged); encoded parameters are checked first and stay medium | Teams/SharePoint links have long queries; a real encoded payload must not hide behind a long query |
| 2026-12-06 | Ruleset 2026.12.2: joining-letter context uses `Script_Extensions` | Arabic tatweel (U+0640) is script Common; ZWJ next to it was wrongly low |
| 2026-12-06 | Final Phase 2 report (2026.12.2): H+L 100% (33/33), I 100% (9/9), 5 attachment fixtures pending, benign high FP 0%, medium 1.5%, tricky high FP 3.3% (1/30, explained) | All PRD §3.3 targets met |
| 2026-12-06 | L3 `<img … src` uses `[^<>]` and placeholders use `[^{}]` | CI showed the old classes scanned up to 200–500 chars from every start (near-quadratic on `<img <img …`, 114 ms); now linear (2 ms). Same matches on real tags/placeholders |
| 2026-12-06 | Timing tests take the best of 3 runs; whole-scan test timeout 60 s | GC/JIT noise and coverage-instrumented CI runners; limits unchanged |
| 2026-12-07 | `safelinks.protection.outlook.com` is a built-in allowed domain; ruleset 2026.12.3 | Your call: Outlook-rewritten links in emailed tickets were the only benign medium findings |
| 2026-12-07 | Originals chunked by UTF-8 bytes (≤ 180,000) instead of characters | KVS values are limited to ~240 KiB; 180k CJK chars would be ~540 KB |
| 2026-12-07 | Storage takes an injected `Store`, Jira wrappers an injected `requestJira` | Testable without global mocks; handlers bind the real ones in Phase 4 |
| 2026-12-07 | Phase 3 does retry *classification* only; mapping to `InvocationError` is Phase 4.5 | SPEC §7.8 lives in `pipeline/errors.ts` |
| 2026-12-07 | Coverage thresholds: 80% lines for `src/storage`, `src/jira`, `src/lib` | Engine keeps 90%; storage/Jira are at 100% now |
| 2026-12-07 | Retry-After honoured only as whole seconds; HTTP-date values fall back to the schedule | Jira sends seconds; avoids clock parsing |
| 2026-12-07 | Dev-only settings override: Forge variables `SHIELD_DEV_PROJECTS` / `SHIELD_DEV_MODE` apply only while stored settings name no project; removed in Phase 6 | No admin UI before Phase 6; FR-IN-3 default is "no project" |
| 2026-12-07 | Intake queues attachment jobs now (worker stub until Phase 7); `deleted:issue` ignored until P1 cleanup | Stay inside the phase |
| 2026-12-07 | AC-4 tested through HTML email (L1); a typed Markdown image is L3 (`[image markup removed: …]`) | The portal cannot insert outside images (Phase 0) |
| 2026-12-07 | Trust cache stores agent status per project key (SPEC: project id) | Permission search takes the key (V-5); one less lookup |
| 2026-12-07 | Gate writes (property, labels, note) are skipped when a hash of the desired gate equals the last one written (`state.gateHash`) and labels already match | Re-delivered events and retries must not re-edit the note or add a second one (AC-7) |
| 2026-12-07 | `shield-flagged` is set when any source is cleaned/flagged (not only when the issue verdict is) | An error on one source must not hide another source's flag |
| 2026-12-07 | processText also skips when the current hash equals the source's `cleanedHash` | SPEC §7.4 checks only `contentHash`; a re-delivered event after cleaning would otherwise rescan our own output and overwrite the `cleaned` verdict |
| 2026-12-07 | Author of summary/description = event actor, else the reporter; of a comment = its author | Events carry the editor; the reporter covers backfill/demo jobs |
| 2026-12-07 | Retry reason `FUNCTION_UPSTREAM_RATE_LIMITED` when Jira sent Retry-After, else `FUNCTION_RETRY_REQUEST`; give up when `retryCount ≥ 5` | SPEC §7.8 |
| 2026-12-07 | AC-4 must be emailed from a customer address; mail from an agent address is skipped as trusted (by design) | SHLD-35 on site |
| 2026-12-07 | Coverage threshold 80% lines for `src/pipeline` | Thin Forge bindings (`runtime.ts`, queue push, handlers) are verified on the dev site |
| 2026-12-06 | Spike removal deployed as major version 3.0.0 (scope removed) | Forge treats scope removal as a major upgrade; dev install needs `forge install --upgrade` |
| 2026-12-07 | Marker appended only when tier-H content was removed; L replacements show their own text | SHLD-37 showed a redundant marker under the image placeholder; FR-NEU-1 ties the marker to hidden text |
| 2026-12-07 | JQL alias `shieldVerdict` validates in Automation (your check) | Phase 6 automation recipe can use the alias |
| 2026-12-07 | Panel `revealedPreview` takes the first finding with a decoded payload (any H rule), not only "H7" | The engine attaches decoded text (H7 behaviour) to the H1/H3 finding itself; there is no separate H7 rule id |
| 2026-12-07 | Panel source keys are checked by parsing (`<type>:<id>`, ≤ 100 chars) and must exist in the issue state; no regex | Same safety as the SPEC regex, nothing to backtrack |
| 2026-12-07 | `getIssueView` also returns each source's findings digest and `canRestore` | The findings table shows without a second call; the UI never guesses restore eligibility |
| 2026-12-07 | Mark reviewed keeps the verdict and the property; `shield-flagged` is removed once every cleaned/flagged source is reviewed | SPEC §7.6 step 4; automations on `shieldVerdict` still hold the ticket |
| 2026-12-07 | Restore and confirm live in one file `pipeline/processReview.ts` and run on `scan-queue` with the issue concurrency key; state changes go through `applySourcePatch` (state, scan record, gate) | Same per-issue serialization as scans; no new queue or manifest change |
| 2026-12-07 | A failed restore/confirm job is retried on transient errors and otherwise only logged; it never marks the source `error` | The content and its verdict are still valid; the agent can click again |
| 2026-12-07 | A restore conflict sets `restoreConflict` and leaves verdict and content unchanged; the next rescan or successful restore clears it | SPEC §7.7 step 2 |
| 2026-12-07 | Upgrade v1.1 adopted after Phase 5 backend; Custom UI replaces UI Kit | Close gaps found against Codegeist 2025 winners without reducing depth |
| 2026-12-08 | Docs renamed to match CLAUDE.md: `UPGRADE.md` → `UPGRADE-v1.1.md`; v1.1 progress merged into `docs/PROGRESS.md` keeping all Phase 0–5 decisions and open issues | Every session reads PROGRESS first; nothing from earlier phases is lost |
| 2026-12-08 | Forge LLMs (`@forge/llm`, Atlassian-hosted) are not "external AI calls" under CLAUDE.md; U-9 may use them after V-22 | Your approval of the Phase 5.5 plan; no egress from the app runtime |
| 2026-12-08 | Keep `jira:customField` `shield-status-field` and `app.rovo` after the spike | V-15/V-19 passed; removing a custom-field module can delete its values |
| 2026-12-08 | U-9 model: `claude-haiku-5-5`, `max_completion_tokens` 400, join content blocks, tolerant JSON parse | V-22: haiku-4-5 did not return clean JSON; 100 tokens was too few |
| 2026-12-08 | Demo kit uses an existing admin-chosen JSM project; no `manage:jira-configuration` | V-24 works but the scope is heavy for Marketplace review |
| 2026-12-08 | Contamination trace: automatic path uses Jira links/JQL/CQL; TWG only from the panel as the user | V-20: TWG runs as the user only |
| 2026-12-08 | TWG GraphQL operation names use the `injshield_<operation>` form; Cypher uses typed relationships | V-20 errors otherwise |
| 2026-12-08 | Spike scopes (`llm`, TWG, Confluence, `manage:jira-configuration`) and `@forge/llm` removed; re-added in the phase that uses them (8, 10, 11) | Keep the install's scope list to what the shipped code uses |
| 2026-12-08 | `build:ui` and the deploy hook removed with the spike; Phase 6.1 adds them back for the real `static/` workspace | No UI to build until Phase 6 |
| 2026-12-09 | `react/no-danger` enforced with core `no-restricted-syntax` on `dangerouslySetInnerHTML`, plus a repo-wide test | `eslint-plugin-react` 7.37 does not support ESLint 10 |
| 2026-12-09 | Custom UI styling uses inline `token()` styles and `@atlaskit/*` components; no `@atlaskit/css` | `cssMap` needs the Compiled build plugin; tokens alone meet U-2 |
| 2026-12-09 | Admin and Get started stay UI Kit until Phase 7 | Phase 6 scope is the issue panel only |
| 2026-12-09 | `toXray` returns `{ segments, truncated }`; `hidden-attr` only for attributes with a finding; unflagged invisible characters (emoji joiners) pass through without a chip | Keeps the AI view readable; flagged content is always shown |
| 2026-12-09 | `SourceState.receivedAt` = first job's `enqueuedAt` (kept across rescans); timeline steps without a time are omitted | U-3 timeline "Received"; older records have no `receivedAt` |
| 2026-12-09 | `SourceDetail` also returns `confirmed`; X-ray text for copy uses `⟦…⟧` tokens (`xrayText`) | Panel shows "Reviewed" without a second call; copy stays plain text |
| 2026-12-09 | "Ask Shield Analyst" ships as "Copy question for AI" (clipboard, with an on-screen fallback) | V-17 blocked: Rovo not on the dev site |
| 2026-12-09 | Findings use a token-styled `<table>`, not `@atlaskit/dynamic-table`; skeletons are token-styled blocks | Issue panel bundle is 294.5 KB gzipped against the 300 KB budget |
| 2026-12-09 | Shield status field: written from `applyGate` when `IssueState.shieldStatus` differs from the verdict's value; best effort (logged `field.write`), retried on the next outcome; field id cached in KVS `field:shield-status` | U-4; a field failure must never block the gate. Existing tickets get the value on their next scan |
| 2026-12-09 | Restore confirmation is inline (section message), not `@atlaskit/modal-dialog` | A modal inside the narrow panel iframe filled the panel with empty space on the dev site; bundle drops to 268 KB gzipped |
| 2026-12-09 | Demo kit protects the chosen project automatically (audited settings change) and creates A–E with `shield-demo`; E copies A's text and is linked "Relates" to A; scans are queued by the resolver | AC-12 on a fresh site; intake ignores app writes; E feeds the Phase 10 trace |
| 2026-12-09 | Tag and zero-width encoders moved from test helpers to `src/engine/encode.ts` | Demo payloads are generated in production code, never pasted |
| 2026-12-09 | Capabilities: JSM projects, protected and recently active projects, field present, last demo run, recipe tick (`recipe:done`); Rovo via `rovo.isEnabled()` in the page; TWG check deferred to Phase 10 | U-11; no TWG scope until Phase 10 |
| 2026-12-09 | `docs/automation-recipe.md`: gate on `labels = shield-scanned AND shieldVerdict in (clean, cleaned, restored)`; queue on `"Shield status" in (Flagged, Cleaned)` | V-10, V-15, V-16 results; cleaned content is safe for AI |
| 2026-12-09 | Admin filters, project lists and mode use native `<select>`/`<input>`/checkboxes styled with tokens; charts are hand-built SVG coloured with `color.chart.*` tokens | U-2 bundle budget (admin 271 KB gzipped); accessible by default |
| 2026-12-09 | `npm run measure` also writes `corpus/summary.json` (numbers only), bundled into "How detection works" | `report.json` is 65 KB; the page needs a dozen numbers |
| 2026-12-09 | Panel styles moved to `static/shared/src/styles.ts`; shared `useResolver`, `Failure`, `IssueLink` (via `router.open`), `CopyButton`, `LIMITS` in `static/shared/src/ui.tsx` | Same look and states across the three Custom UI resources |
| 2026-12-09 | AC-11 verified by unit and component tests only (no second, non-admin agent account on the dev site) | Your call during Phase 7 site checks |
| 2026-12-09 | Get started progress tracker is hand-built (numbered steps, done state from `getCapabilities`); MCP command shows the real app id parsed from the extension `localId` | Bundle budget; admins should not need to look up the app id |
| 2026-12-09 | Safe text for AI (`toSafeText`) is built from the X-ray segments: hidden content becomes one label, external images and suspicious links our own labels, tier-I text `[quoted customer text: "…"]`; decoded payloads never included | Reuses tested X-ray code; no new regex |
| 2026-12-09 | Safe reads authorize through `asUser()` Jira reads only; unknown, denied and malformed-at-Jira keys all answer `not-found-or-no-access`. Stale sources in protected projects get normal `manual` scan jobs; nothing is written | U-5; no existence leak; on-demand scans never write |
| 2026-12-09 | The app's own internal note is left out of safe reads | Not ticket content; it names removed link hosts |
| 2026-12-09 | `RULE_NAMES` moved to `src/engine/rules/names.ts` and re-exported by the panel | One list for UI and AI-facing summaries |
| 2026-12-09 | Fixed quadratic scans: the tag flag-sequence check and the bidi run check now walk at most 9 / 3 code points. One 40,000-tag run took 27 s, now 23 ms; `src/engine/perf.test.ts` scans a 100 KB single run of every invisible kind in under 2 s | Found while measuring AC-U6-4; also protected the event scan worker (120 s timeout) |
| 2026-12-09 | Shield Analyst scope: site ADMINISTER, or ADMINISTER_PROJECTS on the filtered project, sees all records; others get records for issues they can browse via one `POST /permissions/check` as the user (≤ 50 issue ids), with a note in the answer | U-7; the bulk check ignores deleted issues where JQL `key in` would fail |
| 2026-12-09 | Explain output gives technique, severity, status and rule explanation plus intent phrases per rule; never ticket text | AC-U7-2 |
| 2026-12-09 | Agent icon left out (optional in the manifest) | No icon resource yet; Phase 12 polish |
| 2026-12-09 | Panel shows "Ask Shield Analyst" (`rovo.open` with agent `shield-analyst`) only when `rovo.isEnabled()` is true; otherwise, or if opening fails, "Copy question for AI" | V-17/V-23: Rovo is not on amalraj21; the demo site has it |
| 2026-12-10 | Safe reads fail closed without stored state: rich text showing the removal marker counts as `cleaned` (not safe), and the app's internal note is also recognized by its text | MCP calls ran in the Confluence installation on amalraj21, whose storage is empty; SHLD-46/51 came back `clean` |
| 2026-12-10 | DOCX document properties: appended as text for the text rules; only values ≥ `hiddenAttrLongChars` (200) are hidden spans | Every DOCX has a short author/title; marking all properties hidden would flag every Word file (SPEC §6.3 said all) |
| 2026-12-10 | PDF text capped at 500,000 characters (below the 2,000,000 file cap); style parsing without regex except one bounded split | V-9 open issue: a 50-page PDF gave 16.6 M characters in 45 s |
| 2026-12-10 | Attachments are never cleaned: verdict `flagged` or `clean`. Unsupported (e.g. images) and > 10 MB files are recorded as not scanned and stay `clean`; unreadable files end as `error` (gate stays closed) | FR-NEU-8; images are the most common attachment and must not block every ticket |
| 2026-12-10 | Safe reads include stored attachment verdicts; AI clients see "Attachment (PDF)", never the customer-chosen filename | A flagged file made the ticket unsafe but check-ticket still said safe |
| 2026-12-10 | Attachment X-ray from a stored excerpt (≤ 5 regions around findings, ≤ ~300 chars of each hidden part) kept with the findings record; agents can "Mark reviewed" a flagged attachment (no restore) | Resolvers have 25 s and a PDF can take 45 s; without confirm the flagged label could never clear |
| 2026-12-10 | External samples (deepset/prompt-injections Apache-2.0, Bitext CDLA-Sharing-1.0) reported separately from the PRD targets; NC-licensed sets skipped | Honest numbers from text we did not write; the app may be listed commercially |
| 2026-12-10 | Widened I1 (you chose): 16 bounded override phrasings, medium severity (flag only). External injections 3/60 → 33/60 with no new benign findings; the report says it was tuned on that set | Role-play, opinion and trivia prompts left unmatched: they would flag ordinary tickets |
| 2026-12-10 | Ruleset frozen at 2026.12.4 for submission; further rule changes need a version bump and a re-run of `npm run measure` | AC-14 |
| 2026-12-11 | Issue panel layout changed from U-3 (all sections visible) to: status card → what was found (decoded text behind "Show hidden text") → actions → collapsed Details (X-ray, findings, one-line timeline, Restore). Banner removed; AI view above people view | Your review: repeated text and timestamps cluttered the panel. AC-U3-1…3 still pass |
| 2026-12-11 | A ticket whose content all came from trusted authors (skipped, SPEC §7.4) shows "Team-written" (lozenge and panel) instead of Scanning / not scanned | Found on DEMO-8: the lozenge said Scanning forever; the gate already treated it as clean |
| 2026-12-11 | Two Forge apps from one codebase: app A (`6fd514a5…`, today's app) is never submitted and keeps the Codegeist installation link; app B is a registered copy submitted to Marketplace. `forge-apps.json` holds both ids; `npm run deploy:marketplace` switches the manifest to B, deploys production, and switches back | Submitting an app turns off its installation link (Forge "Distribute your apps"); Codegeist requires one, and Devpost staff confirmed a listing link is not accepted |
| 2026-12-11 | Jira only: Phase 10 drops Confluence search (V-21 path) | Your call; free Marketplace listings are not allowed for apps that require a second Atlassian app |
| 2026-12-11 | Display names are no longer stored: comment sources are labelled "Comment" and the panel looks up "Comment by <name>" as the viewing user. The internal note now says "Comment" | Marketplace form: storing only account IDs is "no personal data", so no Personal Data Reporting API is needed |
| 2026-12-12 | Phase 10 without Teamwork Graph: copies are found through issue links, remote links and JQL text search only | Your call: TWG needs `read:graph:issue:jira`, a major version for both apps and a new Marketplace review; the persisted query lives in your account |
| 2026-12-12 | Trace fingerprints are compared in memory and never stored or hashed (origin re-read from the stored original); `contamination-link` keeps only ids, keys and enums | Nothing new to protect; U-8 said SHA-256, which only matters if fingerprints are kept |
| 2026-12-12 | Trace result is one KVS record `trace:<originIssueId>` (≤ 50 copy links) instead of a `contamination-link` entity | The panel reads it in one call; nothing queries by target; no manifest storage change |
| 2026-12-12 | Copies in protected projects are scanned at once as untrusted (`trigger: 'propagation'`) using the project's mode; copies elsewhere get `shield-copy-found` + property `injection-shield-copy`. Propagation scans never start a trace | An agent-pasted copy would otherwise show Team-written and pass the AI gate; no loops |
| 2026-12-12 | Remote links count only when the URL names an issue key (`/browse/KEY-1`); traces run as the app, 30 s after the scan, at most once a minute per issue unless started by hand | Jira only; lets every source of a new ticket finish first |
| 2026-12-12 | Panel actions: "Check for copies" needs EDIT_ISSUES on the origin; "Clean copy" takes only a copy id from the stored trace, protected projects only, and needs EDIT_ISSUES on the copy. A forced clean may rewrite a source an earlier scan only flagged | CLAUDE.md resolver rules; flag-only projects would otherwise never clean a copy |
| 2026-12-12 | U-9 (Forge LLM second opinion) not built | Your call: the `llm` module is a major version for both apps, loses Runs on Atlassian (V-22), changes the Marketplace AI answers and re-triggers review; hidden content is already handled by rules |
| 2026-12-12 | knip checks files, dependencies and binaries (not exports: many are used only by tests); removed unused `@atlaskit/primitives` and `@atlaskit/spinner`. Coverage badge `docs/badges/coverage.json` (shields endpoint), CI fails when it is > 1 point off | Dead code signal without test churn |
| 2026-12-12 | Retention removes, after the retention days: originals (and the state's `origKey`, so Restore disappears), finding details and decoded previews, copy traces, scan records. Audit events are kept 365 days; the purge writes one `retention-purge` audit event with counts. A deleted issue queues a `cleanup` job (any project) that removes all its data except audit events | SPEC §7.10; ticket text never outlives the setting |
| 2026-12-12 | Backfill: admin Settings card "Scan recent tickets" (protected project, 1–30 days, ≤ 500 tickets, flag only unless "Clean hidden content too"); pages of 50 on the backfill queue (concurrency key `issue-backfill`, one run at a time), normal scan/attachment jobs per ticket; run status in `backfill:<runId>` and `backfill:last`; start/stop audited. Replaces the "Coming later" card | SPEC §7.9; judges see results on existing tickets after a fresh install |
| 2026-12-12 | CSV export (Custom UI): Detections "Export CSV" pages the current filters (≤ 1,000 rows), starts a blob download and always offers "Copy CSV" in case the app frame blocks downloads; formula-start cells prefixed with `'` | V-12 was UI Kit only; the download is unverified in the Custom UI sandbox until the site check |
| 2026-12-12 | Custom fields: admin picks text custom fields (paragraph / short text, from `GET /field`) in Settings "More to scan"; source key `customfield:<id>`, read with `expand=names` (label "Field: <name>"), ADF or plain text, written back like the description; scanned on create, on change and by backfill. Not part of safe reads (AI tools get summary, description and comments only) | SPEC §7.4 table; field names are configuration, not personal data |
| 2026-12-12 | "Also scan content written by agents" toggle in "More to scan" (`scanAgentContent`, flag only, never cleaned). Unprotected-project panel shows "Copied hidden content found" with the origin when the `injection-shield-copy` property is set | Phase 10 follow-up from the ENG-1 site check |
| 2026-12-12 | Audit events not about one issue use `issueId: '-'` (`NO_ISSUE`); the test store rejects empty indexed attributes | Forge rejects an empty indexed attribute: backfill start/cancel failed on amalraj21 and the retention purge would have too |
| 2026-12-13 | Hosted demo site is one-atlas-invx (Rovo, project DEMO, app A production) | Only site with Rovo, so Shield Analyst and the action can be shown live |
| 2026-12-13 | Demo reset uses the in-app Demo kit after deleting `shield-demo` tickets, not `scripts/reset-demo.ts` | A local script would need your API token; delete cleanup and the demo kit already do the job |
| 2026-12-13 | Bonus write-ups for Marketplace, Rovo and MCP only | The trace uses Jira links and search, no Teamwork Graph API (Phase 10), so a TWG claim would be weak |
| 2026-12-13 | MCP across products: install the app on Jira only (README, demo guide) | MCP calls on a Jira + Confluence site run in the Confluence install, which has no data |
| 2026-12-13 | No license badge | The repo has no LICENSE file |
| 2026-12-13 | Video has no "before" attack shot; it opens on the X-ray view and narration explains the risk | Your choice; V-14 stays deferred, no claim that an AI obeyed hidden text |
| 2026-12-13 | Codegeist rules read in full (Devpost): installation link must work in a judge's environment, detailed testing instructions required, one grand + one bonus prize per entry, judging Jan 5 – Feb 3 2027 | Shapes `docs/submission/` and the keep-running list in `checklist.md` |
| 2026-12-13 | Docs send judges to the admin page (Settings and Demo kit tabs), not "Get started" | On a fresh install the Get started page is not in the Apps left menu; it opens from Connected apps → ⋯ → Get Started |
| 2026-12-13 | Queue column needs the Shield status field on the space's view screens; docs say so and give the `shieldVerdict` fallback | Fresh site: field missing from the column list and "does not exist" in JQL for the first minutes |
| 2026-12-15 | After submission: removed the stale `PROGRESS-v1.1.md` copy and the video production files (Remotion intro source, end card); `video-script.md` now holds the final chapters and voiceover | Submitted; keep the repo to the app, its tests and the docs judges read |

## Open issues

| Date | Issue | Phase to handle |
| --- | --- | --- |
| 2026-12-13 | Custom-field scanning never checked live (skipped in Phases 11 and 12); unit tests only | Accepted |
| 2026-12-13 | AC-15: install link opens but was not installed on a fresh site; Shield Analyst on one-atlas-invx left no `action.called` log. Check both before or while recording the video | 13 |
| 2026-12-11 | Marketplace review covers version 2.0.0 (deployed before display names stopped being stored); later deploys 2.1.0 and 2.2.0 show as PRIVATE. After approval, make the latest version public so the listing matches the "no personal data" answer | 12 |
| 2026-12-11 | ~~Save the Marketplace review ticket link~~ ECOHELP-196447: https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447 (Codegeist bonus-prize field) | 13 |
| 2026-12-11 | ~~Review blocked on 3 required actions~~ Privacy & Security tab and security questionnaire done 2026-12-11; Partner Verification (ECOHELP-196448) is yours to finish if still open. Record of ids and keys: `docs/marketplace/submission.md` → Submission record | 9 |
| 2026-12-12 | If U-9 AI second opinion (`@forge/llm`) ships, update the Marketplace security questionnaire (Partner - Extended Q13/Q14) and the Privacy & Security tab: they currently say no AI models are used | 11 |
| 2026-12-05 | ~~V-9: 50-page/4.9 MB PDF parse took 45 s and 425 MB~~ Addressed in 9.1: 50-page cap, 500 k-char PDF cap, time budget; worker already has `timeoutSeconds: 900` | 9 |
| 2026-12-06 | Plain email strips U+200B: zero-width decoding unreliable for email; corpus email fixtures use the altered form | 9 (final measurement) |
| 2026-12-06 | Link-title (L2) only reachable via API (HTML email drops `title`, portal cannot set it); don't demo it from email | 7 (demo kit) / 12 (README) |
| 2026-12-06 | V-14 deferred (your call): run 1 used an overt payload and Claude refused. Re-run with realistic steering payloads, an agentic task, a fresh chat and 2–3 clients; must succeed on ≥ 1 client before the video | 12 / 13 |
| 2026-12-06 | I1 `you are now …` and I3 `agent … reply … internal` may fire on benign support text (medium → flagged). Measure on the benign corpus | 9 (final measurement) |
| 2026-12-06 | trk-023: a Markdown image to GitHub's image host is L3 high (the only tricky FP). Kept: same shape as markdown-image exfiltration | 12 (README limitations) |
| 2026-12-06 | ~~Corpus attacks and engine were written by the same author~~ Addressed in 9.4: 260 external samples, reported separately (`corpus/external/`) | 9 |
| 2026-12-08 | V-17/V-18 (Rovo chat)/V-23 (`true` case): Rovo is bought for the org but not added to site amalraj21. Recheck when it is; else use fallbacks (Copy question button, skill text in the agent prompt) | 8 (before 8.4/8.5) |
| 2026-12-08 | ~~MCP action payload: account id not found~~ Resolved 2026-12-10: `action.called` logs `account-id-present` for Rovo and MCP calls | 8 |
| 2026-12-10 | MCP calls on a site with both Jira and Confluence installs run in the Confluence install (separate storage): no settings, records or queued scans there. Safe reads fail closed; stats/detections come back empty. Decide: share state across installs or route MCP to Jira | 10 / 12 |
| 2026-12-12 | Retention and delete cleanup are built (11.4) but production still runs the old version. When both apps are deployed, update `docs/marketplace/privacy.md` Retention (originals, finding details and copy traces removed after the retention days; scan records too; audit events kept a year; all data removed when an issue is deleted) and its effective date | 12 |
