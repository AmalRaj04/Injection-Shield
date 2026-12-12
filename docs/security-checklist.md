# Security checklist (SPEC §15)

Checked 2026-12-12 on branch `phase-11-hardening` (engine 0.1.0, ruleset 2026.12.4). Each item names where it is enforced and which test or check proves it.

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Every resolver authorizes server-side; issue ids come from the context, not the payload | ✅ | `src/handlers/panelResolver.ts` reads `context.extension.issue.id` only. Panel: browse check on every call (`canBrowse`), `EDIT_ISSUES` for restore/confirm/check copies (`src/pipeline/panel.ts`, `src/pipeline/copies.ts`); "Clean copy" accepts only a copy id recorded by the trace and needs `EDIT_ISSUES` on the copy. Admin: `ADMINISTER` on every call (`isAdmin`, `src/pipeline/admin.ts`). Tests: `panel.test.ts` (AC-10), `copies.test.ts`, `admin.test.ts` |
| 2 | `asUser()` for permission checks and user-initiated reads; `asApp()` writes only after those checks or in event-driven jobs | ✅ | Resolvers and Rovo/MCP actions build `userRequest` from `api.asUser()` (`panelResolver.ts`, `adminResolver.ts`, `actions.ts`); safe reads go through Jira as the user (`src/pipeline/safeRead.ts`); app writes happen in queue workers and after resolver checks |
| 3 | Scopes as specified; no egress; `forge lint` clean | ✅ | `manifest.yml`: `read:jira-work`, `write:jira-work`, `read:jira-user`, `read:servicedesk-request`, `storage:app`. No `external.fetch`, no remotes, no `llm` module (U-9 not built). Engine lint bans `fetch`, `node:*` and Forge imports (`eslint.config.js`). `forge lint`: no issues |
| 4 | No secrets in code; no tokens stored | ✅ | The app uses Forge auth only; `.env*` ignored; nothing in KVS holds credentials |
| 5 | Logs carry no end-user data | ✅ | `src/lib/log.ts` drops every field not on an allow-list of ids, enums and counts; `log.test.ts`. Ticket text, URLs, hosts, filenames, names and emails never reach it |
| 6 | Untrusted text rendered as plain text only | ✅ | X-ray and panels render text nodes; hidden characters as escaped `⟦U+XXXX⟧` chips; `scripts/no-danger.test.ts` bans the raw-HTML React prop; `App.test.tsx` "untrusted text is inert (AC-U3-3)" |
| 7 | No `eval`, `new Function`, child processes or dynamic `require` | ✅ | ESLint `no-eval`, `no-implied-eval`, `no-new-func`, `no-restricted-imports` (`child_process`, `fs`, `net`, …) |
| 8 | Zip-bomb and size caps in extractors | ✅ | 10 MB per file (`MAX_FILE_BYTES`), DOCX 50 MB unzipped (`MAX_UNZIPPED_BYTES`), PDF 50 pages / 500,000 characters; zip-bomb fixture in `extractors.test.ts` |
| 9 | Bounded quantifiers only; 100 KB adversarial test per regex (< 100 ms) | ✅ | Engine: `src/engine/safety.test.ts` (all rule, Unicode and fingerprint regexes). Everything else: `src/regexSafety.test.ts` (keys, settings, links, admin, trace, …). Both also assert no unbounded `*`, `+` or `{n,}` |
| 10 | `npm audit` shows no high/critical issues | ✅ | `npm audit --audit-level=high` passes (11 moderate advisories remain); runs in CI |
| 11 | Privacy and security questionnaire answers drafted | ✅ | `docs/marketplace/privacy.md`, `docs/marketplace/security.md`, `docs/marketplace/submission.md` (answers as submitted) |

## Also in place

- **CodeQL** (`security-extended`) on every push, PR and weekly (`.github/workflows/codeql.yml`).
- **Model-supplied inputs** to Rovo actions and MCP tools are validated (issue key pattern, length caps) and unknown or forbidden issues give the same answer, so existence does not leak (`src/pipeline/aiTools.ts`).
- **Original before rewrite**: originals are stored and verified by SHA-256 before any content is changed; the content hash is re-checked before writing (`src/pipeline/processText.ts`, `src/storage/originals.ts`).
- **Attachments are never modified.**
- **No display names stored**; account ids only (Marketplace "no personal data" answer).
