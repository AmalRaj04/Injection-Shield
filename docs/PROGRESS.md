# Progress — Injection Shield

**Current phase:** Phase 5 — REVIEW
**Deadline:** 2026-12-22 12:00 PST

Status values: `NOT STARTED` · `IN PROGRESS` · `REVIEW` · `DONE`

| Phase | Name | Target dates | SPEC sections to read | Status |
| --- | --- | --- | --- | --- |
| 0 | Scaffold + platform verification | Dec 5–6 | §2, §3, §16, §17 tasks 1–2 | DONE (V-14 → Phase 6) |
| 1 | Detection engine | Dec 7–9 | §4, §5, §14.1 | DONE |
| 2 | Corpus + measurement | Dec 9 | §14.2, §14.3 | DONE |
| 3 | Storage + Jira client | Dec 10 | §7.8, §8, §10 | DONE |
| 4 | Event pipeline | Dec 10–11 | §7.1–§7.6, §9.1–§9.3 | DONE |
| 5 | Issue panel + restore | Dec 12–13 | §7.7, §11.1, §11.2, §12.1 | REVIEW |
| 6 | Admin, Get started, Demo kit | Dec 14–15 | §9.4, §10, §11.3, §12.2, §12.3 | NOT STARTED |
| 7 | Attachments + final measurement | Dec 16–17 | §6, §7.5, §14.3 | NOT STARTED |
| 8 | P1 extras (only if on schedule) | Dec 17–18 | §7.9, §7.10 | NOT STARTED |
| 9 | Release: prod deploy, Marketplace, README | Dec 18–19 | §15, §18 | NOT STARTED |
| 10 | Video + submission (done by me) | Dec 20–21 | PRD §12 | NOT STARTED |

---

## Phase 0 — Scaffold + platform verification

- [x] 0.1 Forge app created (UI Kit, Jira) and registered — *I run `forge register`*
- [x] 0.2 Repo layout per SPEC §2.1, tooling (tsconfig, ESLint with engine import ban, Prettier, Vitest), npm scripts
- [x] 0.3 CI workflow per SPEC §14.5, green on a placeholder test
- [x] 0.4 Manifest per SPEC §3 passes `forge lint` (with stub handlers)
- [x] 0.5 Spike handlers that log event payloads (no logic) deployed to dev
- [ ] 0.6 V-1…V-14 checked; results in `docs/verification.md` — V-1…V-13 done; V-14 deferred to Phase 6
- [x] 0.7 Survival matrix in `docs/survival-matrix.md`
- [x] 0.8 Spike code removed or isolated; decisions recorded below

**Exit:** every V-row has pass/fail + decision; SPEC deviations listed under Decisions.

## Phase 1 — Detection engine

- [x] 1.1 ADF types, walker, corpus + offset map, normalization, Unicode sets and context predicates
- [x] 1.2 Rules H1–H5, H7 reveal, H8
- [x] 1.3 Rules H6, L1–L3 (`scanFile` wiring lands with the scan API in 1.4)
- [x] 1.4 Rules I1–I4, severity escalation, verdictHint
- [x] 1.5 Neutralize (ADF + text), display, stableStringify
- [x] 1.6 All §14.1 cases, property tests, regex safety tests; coverage ≥ 90%

**Exit:** `npm run test:cov` green; neutralize postconditions pass.

## Phase 2 — Corpus + measurement

- [x] 2.1 Fixture format + ≥ 40 attack, ≥ 200 benign, ≥ 30 tricky fixtures
- [x] 2.2 `build-corpus-files.ts` (PDF/DOCX/HTML fixtures)
- [x] 2.3 `measure.ts` → `corpus/REPORT.md`
- [x] 2.4 First report reviewed; rule fixes recorded

**Exit:** report generated; targets status known.

## Phase 3 — Storage + Jira client

- [x] 3.1 Settings (defaults, validation), keys
- [x] 3.2 State, findings, originals (chunking + hash), records, audit, trust cache
- [x] 3.3 Jira wrappers (issues, comments, attachments, users, properties, permissions, search) + retry classification
- [x] 3.4 Unit tests with KVS and requestJira mocks

## Phase 4 — Event pipeline

- [x] 4.1 Queues, job types, intake handler
- [x] 4.2 Trust resolution
- [x] 4.3 processText (scan, neutralize, store original, hash re-check, write)
- [x] 4.4 applyOutcome (state, property, labels, internal note, record)
- [x] 4.5 Errors + retries
- [x] 4.6 Verified on dev site: AC-1…AC-5, AC-7 on site; AC-13 by unit tests (AC-6 dropped)

## Phase 5 — Issue panel + restore

- [x] 5.1 panelStatus (lozenge)
- [x] 5.2 panelResolver with server-side auth
- [x] 5.3 issuePanel UI, all states
- [x] 5.4 Restore + confirm jobs
- [x] 5.5 Verified: AC-9 on site, AC-10 by unit tests

## Phase 6 — Admin, Get started, Demo kit

- [ ] 6.1 adminResolver with ADMINISTER check
- [ ] 6.2 Overview, Detections, Settings, Audit tabs
- [ ] 6.3 Get started page
- [ ] 6.4 Demo kit
- [ ] 6.5 Verified: AC-11, AC-12

## Phase 7 — Attachments + final measurement

- [ ] 7.1 Extractors: text, PDF, DOCX, HTML
- [ ] 7.2 processAttachment
- [ ] 7.3 Verified: AC-8
- [ ] 7.4 Final measurement meets PRD §3.3; RULESET_VERSION frozen (AC-14)

## Phase 8 — P1 extras

- [ ] 8.1 Backfill · 8.2 CSV export · 8.3 Retention + cleanup · 8.4 Custom fields · 8.5 Agent scanning · 8.6 EML

## Phase 9 — Release

- [ ] 9.1 Production deploy, install link tested on a fresh site (AC-15)
- [ ] 9.2 README, automation recipe, limitations, privacy
- [ ] 9.3 Marketplace listing submitted
- [ ] 9.4 Security checklist SPEC §15 complete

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

## Open issues

| Date | Issue | Phase to handle |
| --- | --- | --- |
| 2026-12-05 | V-9: 50-page/4.9 MB PDF parse took 45 s and 425 MB. Attachment consumer needs a raised `timeoutSeconds` and a page/text cap | 7 |
| 2026-12-06 | Plain email strips U+200B: zero-width decoding unreliable for email; corpus email fixtures use the altered form | 1 / 2 |
| 2026-12-06 | Link-title (L2) only reachable via API (HTML email drops `title`, portal cannot set it); don't demo it from email | 6 |
| 2026-12-06 | V-14 deferred (your call): run 1 used an overt payload and Claude refused. Re-run with realistic steering payloads, an agentic task, a fresh chat and 2–3 clients; must succeed on ≥ 1 client before the video | 6 / 10 |
| 2026-12-06 | I1 `you are now …` and I3 `agent … reply … internal` may fire on benign support text (medium → flagged). Measure on the benign corpus | 2 |
| 2026-12-06 | trk-023: a Markdown image to GitHub's image host is L3 high (the only tricky FP). Kept: same shape as markdown-image exfiltration | 6 (README limitations) |
| 2026-12-06 | Corpus attacks and engine were written by the same author, so 100% detection is optimistic. Add externally written attack and benign samples before the final measurement | 7 |
