# Injection Shield

[![ci](https://github.com/AmalRaj04/Injection-Shield/actions/workflows/ci.yml/badge.svg)](https://github.com/AmalRaj04/Injection-Shield/actions/workflows/ci.yml)
[![codeql](https://github.com/AmalRaj04/Injection-Shield/actions/workflows/codeql.yml/badge.svg)](https://github.com/AmalRaj04/Injection-Shield/actions/workflows/codeql.yml)
[![coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/AmalRaj04/Injection-Shield/main/docs/badges/coverage.json)](docs/badges/coverage.json)
![Runs on Atlassian](https://img.shields.io/badge/Runs%20on%20Atlassian-no%20egress-0052CC)

**Customer text stays data. AI stays on task.**

Injection Shield is a Forge app for Jira Service Management. It checks every customer-written
request, comment, chosen custom field and attachment for content aimed at AI rather than people
(hidden Unicode instructions, invisible formatting, leak links, visible orders to an AI) and
removes or flags it before Rovo, MCP clients or automations read the ticket.

Prompt injection is an industry-wide problem for every AI client that reads untrusted text:
Claude, Cursor, Copilot and Rovo alike. Rovo and MCP bring powerful AI into the help desk;
Injection Shield lets teams ship AI-assisted support with confidence.

![X-ray issue panel: what people see next to what AI reads](docs/marketplace/assets/1-xray-panel-1840x900.png)

## What it does

- **Scans customer content** in protected service projects: portal and email requests, comments,
  edits, chosen text custom fields, and attachments (PDF, DOCX, HTML, text up to 10 MB).
- **Two modes:** Clean (default) removes hidden content and keeps the original for review;
  Flag-only never changes a ticket. Visible instructions are always flagged, never rewritten.
- **X-ray issue panel:** "What people see" next to "What AI reads", a protection timeline,
  findings, Restore original and Mark reviewed (both audited).
- **Contamination trace:** finds copies of hidden content in linked tickets and through Jira
  search, scans copies in protected projects and labels copies elsewhere.
- **Gate for automations:** labels, a JQL-searchable issue property and a read-only Shield status
  field for queues ([automation recipe](docs/automation-recipe.md)).
- **Admin pages:** overview charts, detections log with CSV export, settings, audit log,
  "Scan recent tickets", data retention, and a Get started page with a demo kit and capability
  check.
- **Built for Rovo and MCP:** the action `shield-check-ticket`, the skill "Safe ticket handling",
  the **Shield Analyst** agent, and MCP tools for safe ticket reads and on-demand scans.

## How it works

1. A Jira event queues a scan; work on one ticket runs one job at a time.
2. A pure, deterministic engine checks the content in four layers: document structure, Unicode,
   file forensics and language patterns (H, L and I rules).
3. In Clean mode the original is stored first, the content hash is re-checked, then the cleaned
   text is written. If storing fails, nothing is rewritten. Attachments are never modified.
4. Labels, the issue property and the status field are set; flagged tickets get one internal note.

Details: [architecture](docs/architecture.md) · [detection rules](docs/detection.md) ·
[threat model](docs/threat-model.md) · [security checklist](docs/security-checklist.md).

## Measured results

From [`corpus/REPORT.md`](corpus/REPORT.md) (ruleset 2026.12.4):

| Metric | Result |
| --- | --- |
| Hidden content detected (tiers H + L) | 100% (38/38) |
| Visible instructions detected (tier I) | 100% (9/9) |
| Benign tickets with a high/critical finding | 0% (0/203) |
| Tricky look-alikes with a high/critical finding | 3.3% (1/30, explained below) |
| External prompt-injection samples flagged | 55% (33/60), see the caveat in the report |

## Install and get started

- **Judges:** use the hosted demo site ([guide](docs/demo-site.md)) or ask for the installation
  link at injectionshield.support@gmail.com.
- **Marketplace:** the listing is in review; requirements are Jira Service Management Cloud and a
  Jira admin. Rovo and MCP exposure are optional.

After installing, open **Settings → Apps → Injection Shield**:

1. **Settings** tab: protect one or more service projects.
2. **Demo kit** tab: create sample tickets to see each detection type.
3. Gate AI automations on the Shield verdict ([recipe](docs/automation-recipe.md)).

A Get started page with the same steps and a capability check opens from Connected apps →
Injection Shield → Get Started.

**MCP:** a site admin turns on *Connected apps → Injection Shield → expose tools to
MCP-compatible apps*; then add `https://mcp.atlassian.com/forge/<appId>` to your MCP client.
**Rovo:** the action, skill and Shield Analyst appear once Rovo is on for the site.

## Limitations

- The app protects what is stored in Jira; it does not sit between AI tools and Jira at read
  time. AI reading a ticket through the Jira UI or the standard Atlassian MCP tools in the
  seconds before the scan finishes may see the original. The app's safe-read tools and the
  safety-check action always return scanned content.
- Jira issue history keeps the original text. Text inside images is not scanned.
- Visible-instruction rules are English-only and flag-only by design.
- Agent-written content is trusted unless "Also scan content written by agents" is on (flag only).
- Plain-text email strips some zero-width characters, so zero-width payloads are unreliable
  through email.
- A link title (rule L2) can only be set through the API, not the portal or email.
- One tricky fixture (trk-023), a Markdown image to a well-known image host, is flagged high:
  it has the same shape as image-based exfiltration, so it is kept on purpose.
- Confluence pages are not scanned. Install the app on Jira only: with an extra Confluence
  install, MCP calls run in the Confluence installation, which has no settings or scan data.

## Privacy

No egress: no external network calls, no remote back ends, no external AI. Data stays in Forge
storage on your site and is removed after the retention period (7–365 days), or when a ticket is
deleted. Ticket text is never logged. Full policy: [privacy](docs/marketplace/privacy.md).

## Development

| Purpose | Command |
| --- | --- |
| Install | `npm ci` |
| Type check, lint, tests | `npm run typecheck && npm run lint && npm test` |
| Coverage | `npm run test:cov` |
| Corpus files and measurement | `npm run fixtures`, `npm run measure` |
| Build UI and deploy to development | `npm run deploy:dev` |

`src/engine/` is pure TypeScript (no Forge, network, clock or randomness); handlers stay thin and
logic lives in `src/pipeline/`. Tests sit next to the code (Vitest).
