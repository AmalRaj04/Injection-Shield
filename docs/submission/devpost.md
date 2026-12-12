# Devpost submission text (paste-ready)

Fill in the two placeholders on Devpost only: `<installation link>` and `<YouTube URL>`. Never
commit them here.

## Project name

Injection Shield

## Elevator pitch (≤ 200 characters)

Customer text stays data. AI stays on task. A Forge app that finds and removes hidden AI
instructions in Jira Service Management tickets before Rovo, MCP clients or automations read them.

## Category and bonus prizes

- Category: **Apps for Business Teams**
- Bonus prizes:
  - **Best Marketplace published app:** review ticket https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447;
  - **Best Agents (Rovo);**
  - **Best app with Atlassian MCP.**

## About the project

### Inspiration

A help desk is the one place where anyone on the internet can write straight into a company's
work tools. Now AI reads that text too: Rovo agents summarize tickets, MCP clients such as Claude,
Cursor and Copilot pull them into a developer's chat, and automations act on them. Prompt
injection is an industry-wide problem for every AI client that reads untrusted text. Text can be
written in invisible Unicode, hidden in formatting, or tucked into an image link, so a person
sees a normal request while the AI reads an extra instruction. I wanted support teams to switch
on Rovo and MCP with confidence, without asking agents to spot characters nobody can see.

### What it does

Injection Shield checks every customer-written request, comment, chosen custom field and
attachment in protected Jira Service Management projects.

- **Hidden content is removed** (Clean mode). The original is stored first, so an agent can
  review or restore it. Flag-only mode never changes a ticket.
- **Visible instructions to an AI are flagged** for a person, never rewritten.
- **The X-ray issue panel** shows "What people see" next to "What AI reads", with a protection
  timeline, findings, Restore original and Mark reviewed.
- **Contamination trace** finds copies of hidden content that spread to linked or similar
  tickets: copies in protected projects are cleaned, others are labelled.
- **Gate for automations:** labels, a JQL-searchable property and a Shield status field let AI
  steps run only on scanned, safe tickets.
- **Built for Rovo and MCP:**
  - the `shield-check-ticket` action and the "Safe ticket handling" skill, which any agent can use;
  - the **Shield Analyst** agent;
  - MCP tools that give Claude and other clients scanned ticket text.
- **Admin pages:**
  - trends and a detections log with CSV export;
  - settings and audit log;
  - "Scan recent tickets" and data retention;
  - a Get started page with a demo kit, so the app shows value in minutes.

### How I built it

- **Forge, Runs on Atlassian:** no outside calls, no remote back end, no outside AI. All data
  stays in Forge storage on the customer's site.
- **Detection engine:** pure TypeScript, deterministic. The same input always gives the same
  output: no clock, network or randomness. It runs four layers:
  - document structure (ADF marks, links, images);
  - Unicode (tag characters, zero-width, bidi controls, variation selectors, look-alikes);
  - file forensics (PDF, DOCX, HTML);
  - language patterns for visible instructions.

  Every regex is bounded and tested against 100 KB adversarial input.
- **Event pipeline:** Jira events go to Forge queues with one job at a time per ticket. Each job
  stores the original, re-checks the content hash, then writes. It never rewrites if storing
  fails. Attachments are never modified.
- **Custom UI:** React and Atlassian Design System components, design tokens only, light and dark
  themes. Untrusted text is rendered only as escaped text.
- **Quality:**
  - 718 tests and 94% line coverage;
  - CodeQL;
  - a measured corpus of 47 attacks, 203 benign tickets and 30 tricky look-alikes, plus 260
    external samples;
  - a threat model and a security checklist in the repo.

### Challenges I ran into

- **Telling attacks from real languages.** Zero-width joiners are needed in emoji, Devanagari and
  Persian; bidi marks are needed in Arabic and Hebrew. 30 "tricky" fixtures keep those clean.
- **Cleaning safely.** Jira content can change while a scan runs, so writes re-check a hash.
  Originals over the storage limit are split into chunks.
- **MCP and Rovo inputs come from a model.** Every tool validates keys, runs as the signed-in user
  and never returns the hidden payload, even when asked to explain it.

### Accomplishments that I'm proud of

- **Measured results** (`corpus/REPORT.md`):
  - 100% of hidden-content attacks detected (38/38);
  - 0% false positives on 203 benign tickets;
  - 1 of 30 tricky look-alikes flagged, and that one is explained.
- **One shield for every AI path:** the same protection covers Rovo, MCP clients and Jira
  Automation.
- **Marketplace:** submitted for listing, with the security questionnaire done.

### What I learned

The safest place to stop prompt injection in a help desk is where the text enters, not in each
AI tool. Making the hidden part visible (the X-ray view) also changes how agents think about the
risk.

### What's next

- Scanning Confluence pages and knowledge base articles.
- More languages for visible-instruction rules.
- An optional, Atlassian-hosted AI second opinion for borderline wording.

## Built with

forge, typescript, react, atlassian-design-system, jira-service-management, rovo, mcp,
forge-storage, forge-queues, vitest

## Links

- Video: `<YouTube URL>`
- Code: https://github.com/AmalRaj04/Injection-Shield
- Marketplace review ticket: https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447

## Submission form fields

**Installation link:** `<installation link>` (Developer console → Injection Shield (Codegeist) →
Distribution).

**Testing instructions:** paste `docs/submission/testing-instructions.md`, or link it:
https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/submission/testing-instructions.md

**How the project meets the technology requirement:** Injection Shield is a Forge app (Node
runtime, Runs on Atlassian) for Jira Service Management and Rovo. Modules it uses:

- `jira:issueContext`: Custom UI X-ray panel with a dynamic status lozenge;
- `jira:adminPage`: admin dashboard and the Get started page;
- `jira:customField`: read-only Shield status field for queues and JQL;
- `jira:entityProperty`: JQL-searchable verdict;
- `trigger`: issue created, updated, commented and deleted, attachment created;
- `consumer`: queues for scans, attachments and backfill;
- `scheduledTrigger`: daily retention purge;
- `action`: six Rovo actions;
- `rovo:skill`, `rovo:agent` (Shield Analyst) and `rovo:mcp` (three MCP tools);
- Forge KVS and custom entities for storage.

**Bonus write-ups:** paste one per selected prize.
- Marketplace: [bonus-marketplace.md](bonus-marketplace.md)
- Rovo: [bonus-rovo.md](bonus-rovo.md)
- MCP: [bonus-mcp.md](bonus-mcp.md)
