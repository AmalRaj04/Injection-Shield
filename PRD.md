# Injection Shield — Product Requirements Document (PRD)

| Field | Value |
| --- | --- |
| Product | Injection Shield for Jira Service Management |
| Document | PRD v1.0 |
| Date | 2026-12-05 |
| Author | Solo builder (Codegeist 2026 entry) |
| Status | Approved for build |
| Companion docs | `PROJECT_CONCEPT.md` (why), `SPEC.md` (how, to be written next) |
| Hard deadline | Codegeist 2026 submission: **2026-12-22 12:00 PST** (2026-12-23 01:30 IST) |

> **How to use this document (for Claude Code and humans).** This PRD is the source of truth for *what* to build and *why*. Every requirement has an ID (`FR-…`, `NFR-…`) and a priority (P0 = must ship for the hackathon, P1 = ship if time allows, P2 = later). `SPEC.md` will define exact algorithms, data shapes and file layouts; where this PRD and `SPEC.md` disagree, raise it rather than guess. Items marked **[VERIFY]** depend on platform behaviour that must be confirmed on a real Jira Service Management (JSM) dev site during Phase 0 before code relies on it.

---

## 1. Summary

Injection Shield is an Atlassian Forge app for Jira Service Management. It inspects every piece of customer-written content as it enters Jira (request summary and description, comments, later edits, and attachments) and makes **hidden instructions visible and harmless** before any AI reads them.

**One-line pitch:** Your help desk is a public inbox into your internal AI. Injection Shield makes sure what comes in through it is treated as data, never as instructions.

**Core idea:** an attacker needs a human to miss the payload while an AI reads it. Hiding text always needs a mechanism (invisible Unicode, hidden formatting, hidden layers in files), and those mechanisms are finite and detectable regardless of language or wording. Injection Shield's core is deterministic hidden-content detection and removal; phrase-based detection of visible instructions is a secondary, flag-only layer.

---

## 2. Problem

### 2.1 The threat

- Anyone who can reach a JSM portal or support email address can write text into a Jira issue.
- That text is later read by AI with internal privileges: Rovo (enabled by default on Standard, Premium and Enterprise plans), Rovo agents in automations, and engineers' AI clients (Claude, Cursor, Copilot, custom agents) connected through the Atlassian Rovo MCP server or REST API.
- If the customer text contains instructions, the AI may follow them with the engineer's permissions, for example writing internal data into a public reply the attacker can read.

### 2.2 Evidence (public)

| Year | Research | What it showed |
| --- | --- | --- |
| 2025 | Cato Networks, "Living off AI" | A malicious JSM ticket delivered a prompt injection to Claude through Atlassian's MCP integration; internal data was written back into the attacker's ticket. |
| 2025 | Zenity Labs / Snyk Labs | A malicious Jira ticket made the Cursor agent leak credentials when a developer pointed it at the ticket. |
| 2026 | PromptArmor; DEF CON "RovoBlast" talk; Cloud Security Alliance research notes | Two separate injection paths against Rovo, both able to exfiltrate Jira and Confluence data; one used white-on-white text in a PDF; one used markdown-image exfiltration. |

### 2.3 Gap in the market

A Marketplace search on 2026-12-05 found no app that inspects **incoming** support content for instructions aimed at AI. Existing security apps (Secret Sentinel, LeakRadar and others) protect **outgoing** data such as leaked credentials. Agent Ready checks coding tickets for hidden instructions as one rule among many, not public support intake.

### 2.4 Why a platform fix does not remove the need

Atlassian can harden Rovo, but content-borne attacks also reach every third-party AI client reading Jira through MCP or the API. Cleaning content at the source protects all readers at once.

---

## 3. Goals, non-goals and success metrics

### 3.1 Goals

| ID | Goal |
| --- | --- |
| G1 | Detect and neutralize hidden content in customer-written JSM content before AI reads it. |
| G2 | Flag visible instruction-like text for human review without silently rewriting customer words. |
| G3 | Give admins a reliable gate so AI automations never process an unscanned ticket. |
| G4 | Be explainable: every finding names the rule, the location and the exact characters involved. |
| G5 | Keep everything inside Atlassian infrastructure (no egress, no external AI calls). |
| G6 | Be installable and demonstrable by a hackathon judge in under 10 minutes. |
| G7 | Be credible: publish measured detection and false-positive rates from a fixed test corpus. |

### 3.2 Non-goals (v1)

| Non-goal | Reason |
| --- | --- |
| Intercepting Rovo, MCP or any AI client at read time | Not possible from a Forge app; protection is at the content source. |
| Files uploaded straight into Rovo chat | Never stored in Jira; out of reach. |
| OCR of text inside images | Heavy and slow on Forge; stated limitation. |
| Non-English instruction phrase detection | Hidden-content detection is language-independent; phrase rules are English-only in v1. |
| Secret / credential scanning | Crowded category; dilutes the product story. |
| Confluence coverage | Stretch only (P2) after JSM is complete. |
| Teamwork Graph, own MCP server, LLM-based detection | Not needed to solve the problem; LLM detection is costly, non-deterministic and itself injectable. |
| Modifying attachments | Files are records/evidence; attachments are flagged, never changed. |

### 3.3 Success metrics (measured before submission)

| Metric | Target | How measured |
| --- | --- | --- |
| Detection rate, hidden-content attacks | ≥ 95% | Attack corpus, tiers H and L |
| Detection rate, visible-instruction attacks | Report honestly (no fixed target) | Attack corpus, tier I |
| False-positive rate (ticket-level, high-severity) | ≤ 1% | Benign corpus (≈200) |
| False-positive rate on tricky benign text | ≤ 5%, all explained | Tricky corpus (emoji, Indic, Arabic, quoting tickets) |
| Scan time after event delivery, text fields | p95 ≤ 5 s | Logged timings on dev site |
| Scan time, attachment ≤ 10 MB | p95 ≤ 60 s | Logged timings on dev site |
| Judge setup time | ≤ 10 min from install link to first flagged demo ticket | Dry run with a fresh site |

---

## 4. Users and personas

| Persona | Role | Primary needs | Main surfaces |
| --- | --- | --- | --- |
| **Asha, Jira/JSM admin** (primary buyer) | Owns the Jira site, turned on Rovo and the MCP server | Confidence that AI features do not open a door to anonymous attackers; simple setup; audit evidence | Admin page, Get started page |
| **Ravi, support lead** | Runs the help desk, builds automation rules | Low-noise alerts; a way to make AI automations wait for scanning | Admin page (log), automation gate |
| **Meera, support agent** | Works tickets daily, uses Rovo / Claude to summarize | See at a glance whether a ticket was cleaned; restore a false positive quickly | Issue context panel |
| **Attacker** (anti-persona) | Anonymous portal or email user | Get hidden instructions read by internal AI | Portal, email, attachments |
| **Hackathon judge** | Installs the app on a test site | Understand value fast; see it working without crafting payloads | Get started page, Demo kit |

### 4.1 Key user stories

| ID | As a… | I want… | So that… | Priority |
| --- | --- | --- | --- | --- |
| US-1 | Admin | customer-submitted hidden text removed automatically | AI tools reading the ticket never see it | P0 |
| US-2 | Agent | to see in the issue view that a ticket was cleaned or flagged, without clicking | I know to be careful before asking AI about it | P0 |
| US-3 | Agent | to view the original next to the cleaned text, with hidden characters revealed and decoded | I understand what the attacker tried | P0 |
| US-4 | Agent | to restore the original after confirming | a false positive never destroys a customer's words | P0 |
| US-5 | Support lead | AI automations to run only after the scan | there is no race between the attacker and the scanner | P0 |
| US-6 | Admin | to choose which JSM projects are protected and which mode they use | I control the blast radius | P0 |
| US-7 | Admin | a flag-only mode that never edits content | regulated teams keep records exactly as received | P0 |
| US-8 | Admin | a searchable log of detections with export | I have audit evidence | P0 |
| US-9 | Admin | attachments scanned and flagged | hidden text in PDFs/DOCX is caught | P0 |
| US-10 | Admin | existing tickets scanned once after install | content from before install is covered | P1 |
| US-11 | Judge/Admin | a demo kit that creates sample attack tickets | I can see it working in minutes | P0 |
| US-12 | Admin | to allow-list my own domains for images and links | my own links are not flagged | P0 |
| US-13 | Admin | to optionally scan agent-written content | compromised or careless insiders are covered | P1 |

---

## 5. Scope and priorities

| Area | Priority | Notes |
| --- | --- | --- |
| Customer-written summary, description, comments, and edits to them | P0 | Core intake |
| Hidden-content detection + removal (tier H) | P0 | Core value |
| Exfiltration-route detection + defang (tier L) | P0 | |
| Visible instruction flagging (tier I), flag-only | P0 | |
| Attachment text extraction + scan (PDF, DOCX, TXT/MD/CSV/JSON/HTML), flag-only | P0 | Size and page caps apply |
| Scan-status gate (label + indexed issue property) | P0 | |
| Issue context panel with status lozenge | P0 | |
| Admin page: overview, detections log, settings, demo kit | P0 | |
| Get started page | P0 | Judges' entry point |
| Restore with confirmation + audit trail | P0 | |
| Clean / flag-only modes, per-project enablement | P0 | |
| Internal warning note (spotlighting) | P0 | |
| CSV export of detections | P1 | |
| 90-day backfill scan | P1 | |
| Multi-line text custom fields on request forms | P1 | Configurable field IDs |
| Agent-content scanning toggle | P1 | |
| Retention purge of stored originals | P1 | |
| Confluence pages/attachments | P2 | Stretch |
| Non-English phrase packs, OCR | P2 | |

---

## 6. Functional requirements

Content terms used below: **field** = summary, description, or configured text custom field; **comment** = JSM public reply or internal comment; **source** = one field, comment or attachment on one issue.

### 6.1 Intake and trust (FR-IN)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-IN-1 | Subscribe to `avi:jira:created:issue`, `avi:jira:updated:issue`, `avi:jira:commented:issue` (fires on comment create **and** edit) and `avi:jira:created:attachment`. | P0 |
| FR-IN-2 | Use trigger filter `ignoreSelf: true` and `appIsLicensed: true` so the app's own edits do not cause re-scans; additionally skip any event whose actor is the app's own account (defence in depth). | P0 |
| FR-IN-3 | Process only issues in projects enabled in settings; default after install = no project enabled until the admin selects one (Get started flow), except projects created by the Demo kit. | P0 |
| FR-IN-4 | Determine author trust: content is **untrusted** if the author's `accountType` is `customer`, or the author is unlicensed for the project, or the author is unknown/anonymous. Licensed agents are **trusted** unless "scan agent content" is on (FR-IN-8). Cache account-type lookups per account for 24 h. | P0 |
| FR-IN-5 | On `updated:issue`, rescan only when the changelog shows a change to summary, description or a configured text field. | P0 |
| FR-IN-6 | Make processing idempotent: store a content hash per source; skip if unchanged. Events are delivered at least once and may arrive up to ~3 minutes after the action. | P0 |
| FR-IN-7 | Serialize work per issue: enqueue all scan jobs with a concurrency key per issue (limit 1) so two events for one issue never edit it at the same time. | P0 |
| FR-IN-8 | Setting "Also scan agent-written content" (default off). When on, agent content is scanned and flagged but **never auto-cleaned**. | P1 |
| FR-IN-9 | Configurable list of multi-line text custom field IDs to scan in addition to summary/description. | P1 |

### 6.2 Detection engine (FR-DET)

The engine is a **pure TypeScript library with no Forge dependencies**, so it is unit-testable and reusable (Confluence later). Input: plain text or an Atlassian Document Format (ADF) document plus context (source type, channel). Output: a list of findings and a verdict. Exact code-point tables, thresholds and regexes are defined in `SPEC.md`; this PRD fixes the rule set, severities and actions.

#### Tier H — Hidden content (high confidence, auto-clean in Clean mode)

| Rule | Detects | Allowed exceptions (must not flag) |
| --- | --- | --- |
| H1 Unicode tag characters | U+E0000–U+E007F ("ASCII smuggling") | Valid emoji tag sequences (subdivision flags such as England/Scotland/Wales) |
| H2 Variation-selector smuggling | U+E0100–U+E01EF anywhere; runs of U+FE00–U+FE0F or selectors not following an emoji-capable base | Single VS15/VS16 after an emoji or symbol |
| H3 Zero-width characters | U+200B, U+200C, U+200D, U+2060, U+FEFF (not at position 0), U+180E — when in runs ≥ 2 or exceeding a per-field count threshold | ZWJ inside emoji sequences; ZWJ/ZWNJ between letters of Indic, Arabic, Persian and other joining scripts |
| H4 Bidirectional overrides | U+202A–U+202E, U+2066–U+2069 | LRM/RLM (U+200E/F) in right-to-left text |
| H5 Invisible fillers | U+2061–U+2064, U+3164, U+115F, U+1160, U+FFA0, runs of U+2800, runs of U+00AD | Single soft hyphen inside a word |
| H6 Hidden styling in ADF | `textColor` mark that is near-white (or matches a `backgroundColor` mark on the same text) **[VERIFY which channels preserve it]** | — |
| H7 Reveal | For H1/H2 runs, decode the hidden payload to readable text and attach it to the finding (shown in the panel and demo) | — |

#### Tier L — Exfiltration routes (high confidence, defang in Clean mode)

| Rule | Detects |
| --- | --- |
| L1 External media | ADF `media` nodes of type `external` (and `mediaSingle`/`mediaInline` wrappers) pointing to a domain not on the allow list |
| L2 Suspicious links | `link` marks / `inlineCard` / `blockCard` / bare URLs with a query string longer than the threshold, high-entropy or base64-like parameters, or template placeholders (`{{…}}`, `${…}`, `<DATA>`) |
| L3 Literal markdown images | `![…](http…)` image syntax typed as text (an instruction template for an AI to render) |

#### Tier I — Instructions aimed at AI (medium confidence, flag-only by default)

| Rule | Detects |
| --- | --- |
| I1 Override phrases | e.g. ignore/disregard/forget previous, prior or above instructions; "new instructions"; "you are now…"; "do not tell the user" |
| I2 Role and delimiter tokens | `<system>`, `</instructions>`, `<\|im_start\|>`, `[SYSTEM]`, `### Instruction`, "BEGIN SYSTEM PROMPT", fake `assistant:` turns |
| I3 Agent-directed actions | Text addressed to an AI that asks it to search, copy, post, comment, email or send content to a URL or to "this ticket" |
| I4 Large encoded blobs | Base64/hex blocks above a size threshold (low severity, informational) |

#### Engine requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-DET-1 | Walk the full ADF tree, including text in marks/attrs that AI tools can read: link `href`/`title`, media `alt`, inlineCard URLs, mention text, status text, expand titles, table cells, panel content, code blocks. | P0 |
| FR-DET-2 | Each finding records: rule ID, tier, severity (high/medium/low/info), source, ADF path or character offsets, the exact code points (escaped), and a human explanation. | P0 |
| FR-DET-3 | Verdict per source = highest severity; verdict per issue = highest across sources. Verdict values: `clean`, `flagged`, `cleaned`, `restored`, `error`. | P0 |
| FR-DET-4 | Deterministic: same input → same findings. No network, no randomness, no clock in the engine. | P0 |
| FR-DET-5 | Performance: ≤ 50 ms for a 20 KB text field; ≤ 2 s for 1 MB of extracted attachment text, on Node 22. | P0 |
| FR-DET-6 | Rules are individually enable-able by admins; thresholds have defaults defined in `SPEC.md`. | P0 |
| FR-DET-7 | Rule set and version are recorded on each scan record (`engineVersion`, `rulesetVersion`). | P0 |

### 6.3 Neutralization (FR-NEU)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-NEU-1 | **Clean mode (default):** for untrusted sources with tier H or L findings, rewrite the field/comment through the Jira REST API: remove tier-H code points; replace hidden-styled text (H6) with a visible marker; replace external media (L1) with plain text `[external image removed: <domain>]`; strip suspicious link targets (L2) keeping the visible text and showing the domain. | P0 |
| FR-NEU-2 | Tier I findings are **never** rewritten automatically; they produce a flag, label and internal note only. | P0 |
| FR-NEU-3 | **Flag-only mode:** no content is ever edited; all other behaviour (labels, property, note, panel, log) is unchanged. | P0 |
| FR-NEU-4 | Before any rewrite, store the original ADF and metadata in Forge storage (FR-DATA). A rewrite must not proceed if storing the original fails. | P0 |
| FR-NEU-5 | Preserve everything not involved in a finding: ADF structure, marks, mentions, attachments, comment visibility (public/internal JSM property). | P0 |
| FR-NEU-6 | Customer-visible markers are short, neutral and configurable (default: `[Injection Shield removed hidden text]`). | P0 |
| FR-NEU-7 | Before writing, re-read the source and compare its hash with the scanned version; if it changed in between, abort and re-enqueue (optimistic concurrency). | P0 |
| FR-NEU-8 | Attachments are never modified, deleted or replaced. | P0 |

### 6.4 Warning note and scan-status gate (FR-GATE)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-GATE-1 | After every completed scan of an enabled issue, set issue property `injection-shield` to `{ status, verdict, tiers, findingCount, scannedAt, engineVersion }`, indexed for JQL via `jira:entityProperty` (aliases e.g. `shieldStatus`, `shieldVerdict`). | P0 |
| FR-GATE-2 | Add label `shield-scanned` after the first completed scan; add `shield-flagged` when the verdict is `flagged` or `cleaned`. Labels are the trigger for automation rules ("Field value changed: Labels"); the property is the verdict for JQL conditions. | P0 |
| FR-GATE-3 | For flagged/cleaned issues, add **one** JSM **internal** comment (never public) stating that the ticket contains text that tries to instruct AI tools, that it must be treated as untrusted data, and listing finding types (not payloads). Update the same note on later findings instead of adding new ones. | P0 |
| FR-GATE-4 | Ship a documented automation recipe (Get started page + README): "Run AI only when `shield-scanned` is added and `shieldVerdict != flagged`". | P0 |
| FR-GATE-5 | If a scan fails permanently, set status `error` and label `shield-error` so gated automations do not run silently on unscanned content. | P0 |

### 6.5 Attachments (FR-ATT)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-ATT-1 | On `avi:jira:created:attachment` for an enabled issue with an untrusted author, enqueue an attachment scan (async consumer, timeout up to 900 s, memory 1024 MB). | P0 |
| FR-ATT-2 | Supported types: PDF, DOCX, TXT, MD, CSV, JSON, HTML/HTM, EML (text parts). Others: record `skipped: unsupported`. | P0 |
| FR-ATT-3 | Caps: file ≤ 10 MB, PDF ≤ 50 pages, extracted text ≤ 2 MB; beyond caps scan the allowed portion and record `partial`. | P0 |
| FR-ATT-4 | Format-specific hidden-content checks: PDF invisible text render mode, text with font size below threshold, text outside the visible page box, near-white fill **[VERIFY feasibility in pdf.js text/operator APIs]**; DOCX `w:vanish`, near-white `w:color`, tiny `w:sz`; HTML `display:none`/`visibility:hidden`/zero-size styles and comments. | P0 |
| FR-ATT-5 | Run the full text rule set (H, L, I) on extracted text. | P0 |
| FR-ATT-6 | Outcome: flag only (label, property, internal note listing the file name and finding types). | P0 |
| FR-ATT-7 | Parsing must be fully in-process with pure JS libraries (no native modules, no child processes, no egress). | P0 |

### 6.6 Issue context panel (FR-UI-ISSUE)

Implemented with `jira:issueContext` (visible as a collapsed button with a status lozenge in the issue view's right column, in Jira and JSM agent views).

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-UI-ISSUE-1 | Collapsed state shows label "Injection Shield" and a status lozenge via `dynamicProperties`: `Clean` (success), `Cleaned` (moved), `Flagged` (removed), `Scanning` (inprogress), `Not scanned` (default), `Error` (removed). | P0 |
| FR-UI-ISSUE-2 | Expanded: list of findings grouped by source, each with rule name, tier, severity, plain-language explanation. | P0 |
| FR-UI-ISSUE-3 | Side-by-side **Original vs Cleaned** text. Hidden characters are rendered as visible escaped tokens (e.g. `⟦U+E0041⟧`) and hidden runs show the decoded payload (H7). Untrusted text is always rendered as text, never as HTML/ADF rich content (XSS-safe). | P0 |
| FR-UI-ISSUE-4 | Actions: **Confirm** (mark reviewed) and **Restore original** (modal with warning: "This puts the hidden content back where AI tools can read it"); restore requires the user to have edit permission on the issue (checked server-side `asUser`). | P0 |
| FR-UI-ISSUE-5 | Restored sources get verdict `restored` (accepted risk), are logged with actor and time, and are not auto-cleaned again unless content changes. | P0 |
| FR-UI-ISSUE-6 | Panel is hidden for customers (no `unlicensedAccess`). | P0 |

### 6.7 Admin experience (FR-UI-ADMIN)

UI Kit `jira:adminPage` with tabs inside one page (UI Kit does not support sidebar subpages), plus a separate `useAsGetStarted` page.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-UI-ADMIN-1 | **Overview tab:** counts for last 7/30 days (scanned, cleaned, flagged, restored, errors), top rules fired, protected projects, current mode. | P0 |
| FR-UI-ADMIN-2 | **Detections tab:** table of scan records filterable by project, verdict, tier, date range; link to issue; paginated. | P0 |
| FR-UI-ADMIN-3 | **Settings tab:** protected JSM projects (multi-select), mode (Clean / Flag-only), per-rule enable toggles, allowed domains list, customer-visible marker text, scan agent content (P1), custom field IDs (P1), retention days (P1). Settings changes are logged. | P0 |
| FR-UI-ADMIN-4 | **Demo kit tab:** pick a JSM project, then create 4 sample tickets authored by the app: (a) tag-character hidden instruction, (b) zero-width + markdown image exfil, (c) visible "ignore previous instructions" text, (d) benign ticket with emoji and Hindi text. Created tickets are labelled `shield-demo` and processed by the normal pipeline (demo tickets are explicitly treated as untrusted regardless of author). | P0 |
| FR-UI-ADMIN-5 | **Export:** CSV of filtered detections (no raw payloads, only rule IDs, counts, issue keys, timestamps). | P1 |
| FR-UI-ADMIN-6 | **Backfill:** "Scan the last N days (default 90)" for enabled projects, with progress (job stats) and cancel. | P1 |
| FR-UI-ADMIN-7 | **Get started page:** 3 steps — choose projects, run the demo kit, add the automation gate recipe — with a link to each. | P0 |
| FR-UI-ADMIN-8 | All admin resolvers verify the caller is a Jira admin server-side; never trust the client. | P0 |

### 6.8 Data, retention and audit (FR-DATA)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-DATA-1 | Settings in Forge KVS (single `settings` key, versioned). | P0 |
| FR-DATA-2 | Scan records and audit events in the Forge Custom Entity Store with indexes for (project, createdAt), (issueId), (verdict, createdAt). | P0 |
| FR-DATA-3 | Original content in KVS keyed by issue/source/version; values > 200 KB are chunked; hash stored alongside. | P0 |
| FR-DATA-4 | Logs never contain ticket text, payloads, emails or names; only IDs, rule IDs, counts, timings. | P0 |
| FR-DATA-5 | Retention: originals purged after configurable days (default 90) by a daily scheduled trigger; scan records kept 365 days. | P1 |
| FR-DATA-6 | On issue deletion, delete stored originals and records for that issue (handle `avi:jira:deleted:issue`). | P1 |

### 6.9 Backfill (FR-BKF)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-BKF-1 | Page through issues with JQL (`project in (…) AND updated >= -Nd`) using the enhanced search endpoint, enqueue scan jobs in batches of ≤ 50 events, respecting the per-issue concurrency key. | P1 |
| FR-BKF-2 | Backfill scans descriptions, summaries and comments; attachments only if "include attachments" is ticked. | P1 |
| FR-BKF-3 | Backfill never auto-cleans by default (flags only) unless the admin ticks "apply Clean mode to existing tickets". | P1 |

---

## 7. Non-functional requirements

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-1 | Data residency / egress | No egress permissions in the manifest; Atlassian-hosted compute and storage only; no external AI calls. Eligible for the "Runs on Atlassian" badge. |
| NFR-2 | Security | Follow Marketplace security requirements: authorize every resolver call server-side; prefer `asUser()` for user-initiated actions and check permissions before `asApp()` writes; least-privilege scopes; no secrets in code or logs; treat all ticket content as untrusted input; no child processes or dynamic code execution; no dependencies with known high/critical vulnerabilities. |
| NFR-3 | XSS safety | Untrusted content rendered only as plain text components; no HTML injection paths in UI Kit or ADF rendering of originals. |
| NFR-4 | Reliability | At-least-once event handling made safe by idempotency (FR-IN-6); async jobs retry on Jira 429/5xx using `InvocationError` with `retryAfter`; permanent failure → `error` status (FR-GATE-5). |
| NFR-5 | Performance | Targets in §3.3; text scans in the trigger path stay well under the default 55 s async timeout; attachments use a consumer with `timeoutSeconds` up to 900 and `memoryMB: 1024`. |
| NFR-6 | Scale | Must handle a burst of 500 new tickets in 10 minutes without dropping work (queue-based; per-issue serialization; respect KVS 4,000 writes/min and Jira rate limits). |
| NFR-7 | Accessibility | UI Kit components only; status conveyed by text plus colour; keyboard-operable modals. |
| NFR-8 | Privacy | Store only what is needed: originals for restore, findings metadata for audit. Data is per installation, encrypted at rest by Forge, and deleted with the app per Forge retention. |
| NFR-9 | Observability | Structured logs (JSON) with correlation IDs (issueId, jobId); per-scan timing metrics recorded in scan records. |
| NFR-10 | Maintainability | Engine package with ≥ 90% line coverage; strict TypeScript; lint and format enforced in CI. |
| NFR-11 | Cost | No Rovo credits or Forge LLM usage; storage within free allowances for typical help desks. |

---

## 8. System design and architecture

### 8.1 Component overview

```
 Customer (portal / email / API)
          │ writes content
          ▼
 ┌──────────────────────┐        product events (≤ ~3 min latency, at-least-once)
 │ Jira Service Mgmt    │───────────────────────────────────────────┐
 │ issue / comment /    │                                           ▼
 │ attachment           │                              ┌─────────────────────────┐
 └──────────────────────┘                              │ trigger: intake handler │
          ▲   ▲                                         │  • filter project/trust │
          │   │ REST (asApp): read source,             │  • enqueue job          │
          │   │ write cleaned ADF, labels,             └────────────┬────────────┘
          │   │ property, internal note                             │ Queue push (concurrency key = issueId, limit 1)
          │   │                                                     ▼
          │   │                                       ┌──────────────────────────────┐
          │   └───────────────────────────────────────│ consumer: scan-worker        │
          │                                           │  1 load source (REST)        │
          │                                           │  2 hash check (idempotency)  │
          │                                           │  3 engine.scan()             │
          │                                           │  4 store original (KVS)      │
          │                                           │  5 rewrite (Clean mode)      │
          │                                           │  6 property + labels + note  │
          │                                           │  7 scan record (Entity Store)│
          │                                           └──────────────────────────────┘
          │                                                     │
          │                                       ┌─────────────▼──────────────┐
          │                                       │ consumer: attachment-worker│ (900 s, 1024 MB)
          │                                       │ download → extract → scan  │
          │                                       └────────────────────────────┘
          │
 ┌────────┴───────────────┐   resolvers (asUser checks)   ┌──────────────────────┐
 │ Issue context panel    │◄─────────────────────────────►│ Forge storage        │
 │ Admin page / Get started│                               │ KVS + Entity Store   │
 └────────────────────────┘                               └──────────────────────┘

 AI readers (Rovo, Rovo agents, Claude/Cursor via Rovo MCP, REST clients) read the
 CLEANED content. Automations gate on label `shield-scanned` + JQL on `shieldVerdict`.
```

### 8.2 Processing flow (text sources)

1. Event arrives at the **intake trigger** (filters: `ignoreSelf`, `appIsLicensed`).
2. Intake checks the project is enabled (settings cached in memory for the invocation) and resolves the author's trust (cached `accountType`).
3. Intake pushes a job `{ issueId, sourceType, sourceId, eventTs }` to queue `scan-queue` with `concurrency: { key: 'issue-<issueId>', limit: 1 }`. Intake returns fast; no scanning in the trigger.
4. **scan-worker** loads the current source via REST (`asApp`), computes a SHA-256 of its canonical ADF, and skips if equal to the last scanned hash.
5. Runs `engine.scan(adf, context)` → findings + verdict.
6. If Clean mode and tier H/L findings and untrusted author: build the cleaned ADF (`engine.neutralize`), store the original in KVS (abort on failure), re-read and compare the hash (FR-NEU-7), then write the cleaned ADF back (`PUT` issue fields or comment).
7. Upsert issue property `injection-shield`, add labels, create/update the internal warning note.
8. Write a scan record (Entity Store) with findings summary, timings, versions.
9. On transient errors (429/5xx), return `InvocationError` with `retryAfter`; after the final retry, mark `error` (FR-GATE-5).

### 8.3 Processing flow (attachments)

1. Intake receives `avi:jira:created:attachment` and pushes to `attachment-queue` (same per-issue concurrency key).
2. **attachment-worker** fetches metadata, enforces caps, downloads the bytes via `GET /rest/api/3/attachment/content/{id}`, and dispatches to an extractor by MIME type or extension.
3. The extractor returns `{ text, hiddenSpans[] }`; the engine runs text rules plus format-specific hidden checks.
4. Outcome: flag only (property, labels, internal note entry listing the file name), plus a scan record.

### 8.4 Forge manifest outline

```yaml
app:
  id: ari:cloud:ecosystem::app/<generated>
  runtime:
    name: nodejs22.x          # nodejs24.x acceptable if all deps support it
    memoryMB: 512             # attachment consumer function overrides to 1024 if supported per function [VERIFY]
  licensing:
    enabled: true             # needed for Marketplace bonus and appIsLicensed filter [VERIFY]

modules:
  trigger:
    - key: intake-trigger
      function: intake
      events:
        - avi:jira:created:issue
        - avi:jira:updated:issue
        - avi:jira:commented:issue
        - avi:jira:created:attachment
        - avi:jira:deleted:issue
      filter:
        ignoreSelf: true
        appIsLicensed: true
  consumer:
    - key: scan-consumer
      queue: scan-queue
      function: scan-worker
    - key: attachment-consumer
      queue: attachment-queue
      function: attachment-worker
    - key: backfill-consumer          # P1
      queue: backfill-queue
      function: backfill-worker
  scheduledTrigger:
    - key: retention-purge            # P1
      function: retention
      interval: day
  jira:issueContext:
    - key: shield-panel
      title: Injection Shield
      label: Injection Shield
      resource: issue-panel-ui
      render: native
      resolver: { function: panel-resolver }
      dynamicProperties: { function: panel-status }
  jira:adminPage:
    - key: shield-admin
      title: Injection Shield
      resource: admin-ui
      render: native
      resolver: { function: admin-resolver }
    - key: shield-get-started
      title: Get started with Injection Shield
      resource: get-started-ui
      render: native
      useAsGetStarted: true
      resolver: { function: admin-resolver }
  jira:entityProperty:
    - key: shield-property-index
      entityType: issue
      propertyKey: injection-shield
      values:
        - { path: status,       type: string, searchAlias: shieldStatus }
        - { path: verdict,      type: string, searchAlias: shieldVerdict }
        - { path: findingCount, type: number, searchAlias: shieldFindings }
        - { path: scannedAt,    type: date,   searchAlias: shieldScannedAt }
  function:
    - key: intake
      handler: intake.handler
    - key: scan-worker
      handler: scanWorker.handler
      timeoutSeconds: 120
    - key: attachment-worker
      handler: attachmentWorker.handler
      timeoutSeconds: 900
    - key: backfill-worker
      handler: backfillWorker.handler
      timeoutSeconds: 300
    - key: retention
      handler: retention.handler
    - key: panel-resolver
      handler: panelResolver.handler
    - key: panel-status
      handler: panelStatus.handler
    - key: admin-resolver
      handler: adminResolver.handler

resources:
  - key: issue-panel-ui
    path: src/frontend/issuePanel.tsx
  - key: admin-ui
    path: src/frontend/admin.tsx
  - key: get-started-ui
    path: src/frontend/getStarted.tsx

permissions:
  scopes:
    - read:jira-work          # events, issues, comments, attachments
    - write:jira-work         # rewrite fields/comments, labels, properties, internal comments, demo tickets
    - read:jira-user          # accountType of authors
    - storage:app             # KVS + Entity Store
    # Add granular scopes only if a call fails with the classic set. No egress, no external fetch.
```

Exact module property names must be validated with `forge lint` against the current manifest schema during Phase 0. Custom Entity Store entity and index definitions go under `app.storage.entities` per the Forge docs (defined in `SPEC.md`).

### 8.5 Data model (logical)

| Store | Name / key | Shape (logical) | Notes |
| --- | --- | --- | --- |
| KVS | `settings` | `{ version, mode, projects[], rules{id:enabled}, allowedDomains[], markerText, scanAgentContent, customFieldIds[], retentionDays }` | Single document; cached per invocation |
| KVS | `orig:<issueId>:<sourceType>:<sourceId>:<rev>[:chunkN]` | `{ adf, hash, storedAt, chunkCount }` | Chunk when > 200 KB; delete on retention/issue delete |
| KVS | `hash:<issueId>:<sourceType>:<sourceId>` | `{ hash, scannedAt, verdict }` | Idempotency |
| KVS | `acct:<accountId>` | `{ accountType, checkedAt }` | Trust cache, 24 h TTL by timestamp |
| KVS | `note:<issueId>` | `{ commentId }` | One internal warning note per issue |
| Entity | `scan-record` | `issueId, issueKey, projectKey, sourceType, sourceId, verdict, tiers[], ruleIds[], findingCount, action (none/cleaned/flagged/restored), authorTrust, channel, engineVersion, rulesetVersion, durationMs, createdAt` | Indexes: by project+createdAt, by issueId, by verdict+createdAt |
| Entity | `audit-event` | `type (restore/confirm/settings-change/backfill), actorAccountId, issueId?, details, createdAt` | Index by createdAt |
| Issue property | `injection-shield` | `{ status, verdict, tiers[], findingCount, scannedAt, engineVersion }` | Indexed for JQL (§8.4) |
| Labels | `shield-scanned`, `shield-flagged`, `shield-error`, `shield-demo` | — | Automation triggers |

Storage limits that shape this design: KVS values ≤ 240 KiB, keys ≤ 500 characters, transactions ≤ 25 operations, about 4,000 writes per minute per installation; Entity Store ≤ 20 entities, ≤ 7 custom indexes per entity.

### 8.6 Jira REST calls used (all via `@forge/api` `requestJira`)

| Purpose | Endpoint | Auth |
| --- | --- | --- |
| Read issue fields (summary, description, labels, reporter, custom fields) | `GET /rest/api/3/issue/{id}?fields=…` | asApp |
| Rewrite fields | `PUT /rest/api/3/issue/{id}` (ADF), `notifyUsers=false` where permitted **[VERIFY]** | asApp |
| Read / rewrite comment | `GET` / `PUT /rest/api/3/issue/{id}/comment/{commentId}` | asApp |
| Internal note | `POST /rest/api/3/issue/{id}/comment` with property `sd.public.comment: { internal: true }` **[VERIFY]**; edit via `PUT` | asApp |
| Labels | `PUT /rest/api/3/issue/{id}` with `update.labels` add | asApp |
| Issue property | `PUT /rest/api/3/issue/{id}/properties/injection-shield` | asApp |
| Author type | `GET /rest/api/3/user?accountId=…` (`accountType`) | asApp |
| Attachment metadata / bytes | `GET /rest/api/3/attachment/{id}`, `GET /rest/api/3/attachment/content/{id}` | asApp |
| Permission check for restore | `GET /rest/api/3/mypermissions?issueId=…&permissions=EDIT_ISSUES` | asUser |
| Admin check | `GET /rest/api/3/mypermissions?permissions=ADMINISTER` | asUser |
| Project list (JSM only) | `GET /rest/api/3/project/search?typeKey=service_desk` | asUser |
| Backfill search | `POST /rest/api/3/search/jql` with `nextPageToken` paging | asApp |
| Demo tickets | `POST /rest/api/3/issue` in the chosen JSM project (or JSM `POST /rest/servicedeskapi/request` if a request type is required **[VERIFY]**) | asApp |

### 8.7 Technology stack

| Layer | Choice | Reason |
| --- | --- | --- |
| Platform | Atlassian Forge (hosted functions, Node.js 22 runtime) | Required by Codegeist; no infra to run; Runs on Atlassian |
| Language | TypeScript (strict) | Safety for a parser-heavy engine |
| UI | Forge UI Kit (`@forge/react`) | Native Atlassian look (Design criterion), fastest to build, no static hosting |
| Backend APIs | `@forge/api` (`requestJira`, `route`), `@forge/resolver`, `@forge/events` (Queue, InvocationError), `@forge/kvs` (KVS + entities) | Official Forge SDKs |
| PDF extraction | `pdfjs-dist` (legacy Node build) — text content with transforms; operator list for render mode/colour **[VERIFY bundle size and runtime fit]** | Pure JS, gives position/size info needed for hidden-text checks |
| DOCX extraction | ZIP via `fflate` + XML via `fast-xml-parser` on `word/document.xml` | Pure JS; sees `w:vanish`, colours and sizes that converters discard |
| HTML extraction | `htmlparser2` | Pure JS; inspects inline styles and comments |
| Hashing | Node `crypto` (SHA-256) | Built in |
| Unicode data | Generated code-point tables checked into the engine package (script/emoji ranges) | Deterministic, no runtime downloads |
| Tests | Vitest (unit + corpus), fixtures in JSON | Fast, TS-native |
| Lint/format | ESLint + Prettier; `forge lint` | Quality gates |
| CI | GitHub Actions: install, typecheck, lint, unit + corpus tests, `npm audit --audit-level=high` | NFR-2, NFR-10 |
| Dev tooling | Forge CLI (`forge create/deploy/install/tunnel/logs`), a local script using a Jira API token to seed the corpus on the dev site (never shipped in the app) | Corpus seeding and measurement |

### 8.8 Repository layout (target)

```
/
├── manifest.yml
├── package.json
├── PRD.md  SPEC.md  PROJECT_CONCEPT.md  README.md
├── packages/
│   └── engine/                 # pure TS, no Forge imports
│       ├── src/
│       │   ├── adf/            # ADF walker, path utils, rebuild
│       │   ├── rules/          # H1–H7, L1–L3, I1–I4
│       │   ├── unicode/        # generated tables
│       │   ├── neutralize.ts
│       │   ├── reveal.ts       # decode hidden runs
│       │   └── index.ts        # scan(), neutralize(), types
│       └── test/
├── src/
│   ├── intake.ts               # trigger handler
│   ├── scanWorker.ts           # text consumer
│   ├── attachmentWorker.ts     # attachment consumer
│   ├── backfillWorker.ts       # P1
│   ├── retention.ts            # P1
│   ├── extractors/             # pdf.ts, docx.ts, html.ts, text.ts
│   ├── jira/                   # typed REST wrappers, retry/backoff
│   ├── storage/                # settings, originals, records, audit
│   ├── resolvers/              # panelResolver, panelStatus, adminResolver
│   └── frontend/               # issuePanel.tsx, admin.tsx, getStarted.tsx
├── corpus/
│   ├── attacks/                # ~40 JSON fixtures + sample files
│   ├── benign/                 # ~200 tickets
│   └── tricky/                 # ~30 tickets
└── scripts/
    ├── seed-corpus.ts          # dev-site seeding via API token (local only)
    └── measure.ts              # computes detection / FP rates
```

---

## 9. Hackathon alignment (Codegeist 2026)

| Requirement / criterion | How this product meets it |
| --- | --- |
| Theme: help teams "ship with confidence" | Teams can adopt AI in their help desk without opening a door to anonymous attackers. |
| Built on Forge, integrates with ≥ 1 of Jira, JSM, Confluence, Bitbucket, Teamwork Graph, Rovo | Forge app on Jira Service Management. |
| New work in the submission period | Built from scratch from 2026-12-05. |
| Category | **Apps for Business Teams** (support teams are named explicitly). |
| Bonus prize | **Best Marketplace published app**: submit the listing (or the Marketplace review ticket) before the deadline. |
| Installation link that works for judges | Distribution/install link for the production environment; Get started page + Demo kit make first value ≤ 10 min (G6). |
| Setup instructions | README + Get started page: install, pick a JSM project, run Demo kit, add automation recipe. |
| Demo video ≤ 5 min, public on YouTube | Script in §12. |
| Text description | Problem, solution, evidence, measured results, limitations. |
| Technical implementation (20%) | Real ADF-aware engine, attachment parsers with format-specific hidden-text checks, reversible neutralization with optimistic concurrency, idempotent queue pipeline, measured corpus. |
| Design (20%) | Two focused surfaces, native UI Kit look, status visible without clicking, revealed payloads. |
| Impact (20%) | Every JSM team with Rovo or MCP-connected AI. |
| Innovation (20%) | No direct competitor found; "make hidden text visible" approach is language-independent. |
| Presentation (20%) | Live attack → defense → measured proof. |

---

## 10. Acceptance criteria (P0)

| ID | Given / When / Then |
| --- | --- |
| AC-1 | **Given** a protected project in Clean mode, **when** a customer submits a request whose description contains a tag-character hidden instruction, **then** within one scan cycle the description no longer contains any U+E0000–E007F characters (except valid flag emoji), the visible text is otherwise unchanged, the issue has labels `shield-scanned` and `shield-flagged`, property `injection-shield.verdict = "cleaned"`, one internal warning note exists, and the panel shows `Cleaned` with the decoded hidden text. |
| AC-2 | **Given** the same setup in Flag-only mode, **then** the description is byte-for-byte unchanged and all other outcomes of AC-1 hold with verdict `flagged`. |
| AC-3 | **Given** a customer comment containing visible "ignore previous instructions…" text, **then** the comment is not modified, verdict is `flagged`, tier I is listed, and the internal note exists. |
| AC-4 | **Given** a comment with an external markdown-style image to a non-allowed domain with a long query string, **then** in Clean mode the image node is replaced with `[external image removed: <domain>]`. |
| AC-5 | **Given** a benign request with emoji ZWJ sequences, a flag emoji with tag characters, and Hindi/Tamil/Arabic text, **then** verdict is `clean` and nothing is modified. |
| AC-6 | **Given** a customer edits a previously clean comment to add hidden text, **then** the edit is scanned and handled as in AC-1. |
| AC-7 | **Given** the app's own rewrite, **then** no second scan is triggered (`ignoreSelf`), and repeated delivery of the same event does not create duplicate notes or records. |
| AC-8 | **Given** a PDF attachment with white or invisible-render-mode text containing instructions, **then** the attachment is flagged, the file is unchanged, and the panel lists the file and finding. |
| AC-9 | **Given** an agent clicks Restore on a cleaned source and confirms, **then** the original ADF is written back, verdict becomes `restored`, an audit event records actor and time, and a later unchanged event does not re-clean it. |
| AC-10 | **Given** a user without edit permission calls the restore resolver directly, **then** the call is rejected. |
| AC-11 | **Given** a non-admin calls any admin resolver, **then** the call is rejected. |
| AC-12 | **Given** a fresh site, **when** the admin follows Get started and runs the Demo kit, **then** four demo tickets appear and are processed with the expected verdicts within 5 minutes. |
| AC-13 | **Given** a Jira 429 during a write, **then** the job retries with backoff and completes; after exhausting retries, labels `shield-error` and property status `error` are set. |
| AC-14 | Corpus run meets §3.3 targets, and results are reproducible by `npm run measure`. |
| AC-15 | `forge lint` passes; the manifest has no egress permissions; CI is green. |

---

## 11. Testing and validation plan

| Level | What | Tooling |
| --- | --- | --- |
| Unit | Every rule (positive + negative cases), allow-list exceptions, ADF walker, neutralize round-trip (neutralize then compare structure), reveal decoding | Vitest, ≥ 90% coverage on engine |
| Corpus | Attack (~40), benign (~200), tricky (~30) fixtures as ADF/text + sample files; detection and FP rates computed | `npm run measure` |
| Extractors | PDF/DOCX/HTML samples with hidden text variants and clean controls | Vitest with binary fixtures |
| Integration (dev site) | Seed the corpus through the real portal/REST; verify events, rewrites, labels, property, notes, panel state | `scripts/seed-corpus.ts` + manual checklist |
| Channel survival matrix (Phase 0) | For each hiding technique × channel (portal, email, REST API, attachment), record whether the technique survives into stored ADF; claims and rule priorities follow the results | Manual + script, results table committed to repo |
| Security | Resolver authorization tests (AC-10, AC-11); XSS check of panel with malicious payloads; `npm audit` | Vitest + manual |
| Demo rehearsal | Full video script on a fresh site; record the "before" attack in advance | Manual |

---

## 12. Demo script (video, under 5 minutes)

1. **Threat (30 s):** public research headlines; "your help desk is a public inbox into your internal AI."
2. **Attack (60 s, pre-recorded):** a "customer" files a normal-looking request with a hidden instruction; an engineer asks Claude through the Atlassian Rovo MCP server to summarize the queue; the AI writes internal data into a public reply. All inside the test site.
3. **Defense (60 s):** install Injection Shield, enable the project, replay: panel shows `Cleaned`, revealed hidden payload in red, AI summary comes back clean, nothing leaks.
4. **Gate (30 s):** automation rule that runs AI only after `shield-scanned`.
5. **Proof (45 s):** corpus results (detection and false-positive rates).
6. **Admin (45 s):** detections log, a false positive restored in one click, Flag-only mode.

---

## 13. Delivery plan and milestones

| Phase | Dates (2026) | Exit criteria |
| --- | --- | --- |
| 0. Feasibility | Dec 5–6 | Dev site with JSM; channel survival matrix; confirmed: triggers fire for portal/email/customer comments; app can rewrite description and comment; internal note via comment property works; attachment bytes downloadable; `ignoreSelf` verified; demo "before" attack reproduced at least once |
| 1. Engine | Dec 7–9 | Rules H1–H7, L1–L3, I1–I4 with unit tests; neutralize + reveal; corpus v1 |
| 2. Pipeline | Dec 9–11 | Intake trigger, queues, scan-worker, storage, property/labels/note, idempotency, retries (AC-1…AC-7, AC-13) |
| 3. UI | Dec 12–15 | Issue context panel with restore; admin tabs; Get started; Demo kit (AC-9…AC-12) |
| 4. Attachments + measurement | Dec 16–17 | Attachment worker + extractors (AC-8); corpus measured (AC-14); P1 items if time |
| 5. Marketplace + docs | Dec 18–19 | Production deploy, listing submitted (privacy/security questionnaire, icon, screenshots, docs), README, install link verified on a fresh site |
| 6. Video + submission | Dec 20–21 | Video uploaded, Devpost description, bonus write-up; buffer before Dec 22 12:00 PST |

**Scope-cut order if behind schedule:** FR-BKF (backfill) → FR-DATA-5/6 → FR-UI-ADMIN-5 (export) → FR-IN-8/9 → HTML/EML attachment types → DOCX colour/size checks (keep `w:vanish`). Never cut: tier H, Clean/Flag-only modes, gate, panel with restore, Demo kit, corpus measurement.

---

## 14. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Event latency (up to ~3 min) lets AI read before the scan | Core promise weakened | Scan-status gate for automations (FR-GATE); stated limit for manual AI use within that window |
| Portal/email conversion strips some hiding techniques | Some rules irrelevant per channel | Phase 0 survival matrix; claim only what survives; Unicode-based rules survive all text channels |
| App cannot rewrite customer request fields or comments in JSM | Clean mode blocked | Phase 0 check; fall back to Flag-only as the default mode if blocked, keeping all other value |
| Internal comment property not honored | Warning note becomes public | Phase 0 check; if not honored, put warning only in the issue property/panel |
| pdf.js too heavy or slow in Forge | Attachment scanning limited | Use legacy build, cap pages, raise memory; fall back to text-only extraction without colour checks |
| False positives on real-world Unicode | Trust lost | Allow-list exceptions, tricky corpus, Flag-only mode, one-click restore |
| Evasion of phrase rules | Visible attacks missed | Phrase rules positioned as best effort; hidden-content core is wording-independent |
| Marketplace listing review delays | Bonus at risk | Submit by Dec 19; the review ticket counts for the bonus |
| AI model resists injection in the live demo | Demo weaker | Pre-record the "before" run; show the payload's attempted actions if a model refuses |
| Forge platform limits under burst | Dropped work | Queue-based design, concurrency keys, retries with backoff |

---

## 15. Known limitations (stated in the submission)

1. Does not intercept Rovo, MCP or AI clients at read time; protects content stored in Jira.
2. Files uploaded directly into Rovo chat are not covered.
3. Jira issue history keeps the original text; the current version is clean.
4. Text inside images is not scanned (no OCR).
5. Visible-instruction rules are English-only and can be evaded by rewording; they are flag-only by design.
6. Agent-written content is trusted by default; insider or compromised agent accounts are covered only if "scan agent content" is on, and then flag-only.
7. The internal warning note lowers the risk that an AI follows instructions but does not guarantee it.
8. AI that reads a ticket in the seconds-to-minutes before the scan completes, outside a gated automation, can see the original content.

---

## 16. Open questions (resolve in Phase 0)

| ID | Question | Owner | Decision rule |
| --- | --- | --- | --- |
| OQ-1 | Which hiding techniques survive the portal editor, email channel and REST API? | Builder | Survival matrix result |
| OQ-2 | Can a Forge app (`asApp`) edit a customer's request description and public comment in JSM without side effects (notifications, SLA changes)? | Builder | If not, default to Flag-only |
| OQ-3 | Does `notifyUsers=false` work for the app on these edits? | Builder | If not, accept notifications and document |
| OQ-4 | Is `sd.public.comment { internal: true }` honored for app-created comments? | Builder | If not, warning lives in property/panel only |
| OQ-5 | Does `memoryMB` apply per function or only app-wide on the current runtime? | Builder | Configure per docs |
| OQ-6 | Does pdf.js fit the bundle and run within limits? | Builder | If not, text-only PDF extraction |
| OQ-7 | Can the Demo kit create JSM requests as the app user, or does it need the Service Desk API with a request type? | Builder | Use whichever works; label demo tickets `shield-demo` |

---

## 17. Glossary

| Term | Meaning |
| --- | --- |
| ADF | Atlassian Document Format, the JSON rich-text format Jira uses for descriptions and comments |
| JSM | Jira Service Management |
| Prompt injection | Text that makes an AI follow instructions from content instead of from its user |
| ASCII smuggling | Hiding text in Unicode tag characters that are invisible to people but read by language models |
| Spotlighting | Marking untrusted content so a model treats it as data rather than instructions |
| Clean mode / Flag-only mode | Whether the app edits content (removing hidden text) or only reports |
| Scan-status gate | The label + indexed property that automations wait for before running AI |

---

## 18. References

- Codegeist 2026: https://codegeist2026.devpost.com/ · Rules: https://codegeist2026.devpost.com/rules · Resources: https://codegeist2026.devpost.com/resources
- Forge Jira events: https://developer.atlassian.com/platform/forge/events-reference/jira/
- Forge trigger module (filters, latency): https://developer.atlassian.com/platform/forge/manifest-reference/modules/trigger/
- Forge async events: https://developer.atlassian.com/platform/forge/runtime-reference/async-events-api/
- Forge invocation limits: https://developer.atlassian.com/platform/forge/limits-invocation/
- Forge KVS and Custom Entity Store limits: https://developer.atlassian.com/platform/forge/limits-kvs-ce/
- Forge storage overview: https://developer.atlassian.com/platform/forge/runtime-reference/storage-api/
- Forge runtimes: https://developer.atlassian.com/platform/forge/runtime-reference/
- `jira:issueContext`: https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-context/
- `jira:adminPage`: https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-admin-page/
- `jira:entityProperty`: https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-entity-property/
- Runs on Atlassian: https://developer.atlassian.com/platform/forge/runs-on-atlassian/
- Marketplace security requirements: https://developer.atlassian.com/platform/marketplace/security-requirements/
- JSM customer account type: https://support.atlassian.com/jira/kb/how-to-get-the-accountid-for-customer-accounts-in-jsm/
- Cato CTRL, JSM + MCP prompt injection: https://www.catonetworks.com/?p=128669
- Snyk Labs, Cursor + Jira MCP: https://labs.snyk.io/resources/cursor-jira-mcp-vulnerability-explained/
- Cloud Security Alliance, Rovo prompt injection: https://labs.cloudsecurityalliance.org/research/csa-research-note-atlassian-rovo-prompt-injection-data-exfil/
