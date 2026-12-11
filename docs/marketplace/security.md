# Security self-assessment answers — Injection Shield

Draft answers for Atlassian's Marketplace security self-assessment. Sources: SPEC §15, CLAUDE.md security rules, `manifest.yml`, `.github/workflows/ci.yml`. Placeholder: `SUPPORT_EMAIL`.

## Platform and hosting

**Where does the app run?**
On Atlassian Forge only (Node.js 22 runtime). There is no back end outside Atlassian, no remote, and no external fetch.

**Does the app send data outside Atlassian?**
No. The manifest declares no egress and no remotes. Attachment parsing (PDF, DOCX, HTML, text) runs in-process with pure JavaScript libraries. No native modules, no child processes.

**Does the app call external AI services?**
No.

**Where is data stored?**
Forge storage only: Forge key-value storage and the Custom Entity Store. See `privacy.md` for each item.

## Permissions (scopes)

| Scope | Used for |
| --- | --- |
| `read:jira-work` | Read ticket fields, comments and attachments in protected projects |
| `write:jira-work` | Write cleaned content, labels, the issue property, the Shield status field and the internal note |
| `read:jira-user` | Tell agents from customers, to decide whether content is trusted |
| `read:servicedesk-request` | Read service desk request data |
| `storage:app` | Forge storage |

No admin-level Jira configuration scope is requested.

## Authentication and secrets

**Does the app store credentials or tokens?**
No. It needs none. Forge handles authentication. No secrets are in the code or the repository.

## Authorization

**How are user actions authorized?**
On the server, on every resolver call. The browser is never trusted.

- Issue ids come from the Forge context (`req.context.extension.issue.id`), never from the request payload.
- Issue panel: the caller must be able to open the issue, checked as the user (`asUser()`).
- Restore original and Mark reviewed: the caller must have the Edit issues permission on that issue, checked as the user.
- Admin page and Get started page: every call checks the Administer Jira global permission as the user.
- `asApp()` writes happen only after those checks, or inside event-driven jobs for protected projects.

**How are Rovo actions and MCP tools authorized?**
Inputs come from an AI model and may be wrong, so the app validates them and never uses them for authorization.

- Issue keys must match `^[A-Z][A-Z0-9_]{0,9}-\d{1,9}$`. Text input is limited to 100,000 characters. Numbers are range-checked (for example 1 to 25 detections).
- The issue is read with `asUser()` as the invoking user (`context.accountId`). Unknown keys, malformed keys and issues without access all return the same answer: `not-found-or-no-access`. This does not reveal whether an issue exists.
- Statistics and detection lists: full results only for users with Administer Jira, or Administer projects on the filtered project. Other users get records only for issues they can open, checked with one permission call as the user.
- On-demand scans for AI tools never write to Jira or storage.

**What do AI-facing outputs contain?**
Cleaned plain text and finding summaries only. Never raw ticket payloads, never Atlassian Document Format, and never decoded hidden text. The app's own internal note and customer-chosen attachment file names are left out.

## Input handling and injection

**How is untrusted ticket content rendered?**
As plain text only. Hidden characters appear as escaped tokens such as `⟦U+E0041⟧`. Content is never rendered as HTML or rich text. React's default escaping is used; `dangerouslySetInnerHTML` is banned by a lint rule and by a repository-wide test.

**Does the code use dynamic code execution?**
No `eval`, no `new Function`, no dynamic `require`, no child processes.

**How are regular expressions protected against catastrophic backtracking?**
All regexes use bounded quantifiers only (for example `{0,200}`). Every regex has a test that feeds 100 KB of adversarial input. A performance test scans a 100 KB run of each invisible character type in under 2 seconds.

**How are file-parsing risks handled?**
Size and work caps: files over 10 MB are not parsed; PDFs are read up to 50 pages and 500,000 characters, with a time budget; DOCX archives have a size limit against zip bombs. Files that cannot be read are marked as errors.

**Are attachments modified?**
Never. Attachments are flagged only.

## Data integrity

- The original content is stored before any rewrite. If storing fails, the rewrite does not happen.
- Before writing, the app re-reads the content and compares its hash with the scanned version. If it changed, the write is cancelled and the content is scanned again.
- All work on one ticket goes through queues with a per-issue concurrency key (limit 1), so two jobs never edit the same ticket at once.
- The app ignores events caused by its own edits.
- Restores and settings changes are written to an audit log with the acting user's account id.

## Logging and monitoring

**Do logs contain personal data or customer content?**
No. Logs carry only ids, rule ids, counts, verdicts and timings. A typed logging helper rejects any other field. Ticket text, decoded hidden text, URLs, host names, file names, display names and email addresses are never logged.

## Secure development

**What checks run on each change?** (GitHub Actions on every push and pull request)

- TypeScript strict type check
- ESLint, including the `dangerouslySetInnerHTML` ban and the engine purity rules (no network, clock or randomness in the detection engine)
- Unit and component tests with coverage thresholds (engine at least 90% of lines)
- Custom UI build and bundle-size check
- Detection measurement on the test corpus
- `npm audit --audit-level=high`

`forge lint` runs before each deploy.

**Dependencies:**
Pinned with `package-lock.json`, installed with `npm ci`. `npm audit` must show no high or critical issues.

## Vulnerability reporting

Report security issues to `SUPPORT_EMAIL`. Please do not include real customer data in reports.
