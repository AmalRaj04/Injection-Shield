# Marketplace listing — Injection Shield

Text to paste into the Marketplace listing form. Numbers come from `corpus/REPORT.md` (ruleset 2026.12.4).

## App name

Injection Shield

## Tagline (≤ 80 characters)

Customer text stays data. AI stays on task.

## Summary (≤ 250 characters)

Injection Shield checks customer requests, comments and attachments in Jira Service Management for hidden instructions aimed at AI. It removes hidden text, flags the rest, and keeps the original for review.

## Highlights

### 1. See what AI reads

The X-ray view in the issue panel shows two columns: what people see, and what an AI tool reads. Hidden characters, hidden styling and leak links show up as labelled blocks, so an agent can judge a ticket in seconds.

### 2. Clean at the source, keep the record

In Clean mode, hidden content is removed from the ticket and outside images become plain text. Visible text is never rewritten. The original is stored first, and an agent can restore it with one click.

### 3. Built for Rovo and MCP

The Check ticket safety action, the Safe ticket handling skill and three MCP tools give AI tools scanned, cleaned ticket text. The Shield Analyst agent answers questions about detections in Rovo chat.

## Full description

Rovo and MCP bring powerful AI into your help desk. Injection Shield keeps customer text as data, never instructions.

Anyone who can reach your support portal or support email can put text into Jira. AI tools then read that text: Rovo, Rovo agents, automation rules, and assistants such as Claude, Cursor or Copilot connected through MCP. Prompt injection is an industry-wide problem for every AI client. A ticket can carry instructions that people cannot see but a model reads.

Injection Shield scans customer-written content when it arrives and when it is edited. Hiding text always needs a mechanism, and the mechanism can be detected:

- Unicode tag characters, zero-width runs, bidirectional controls and invisible fillers
- Text styled to be invisible, such as near-white text
- Outside images and links that could carry data out of your site
- Phrases and fake role markers that address an AI directly
- Hidden text in PDF, DOCX, HTML and text attachments

What happens next depends on confidence. Hidden content and leak routes are removed in Clean mode; the visible text is unchanged. Visible instructions aimed at AI are flagged only, because real tickets sometimes quote them. Attachments are never changed; they are flagged.

Every scanned ticket gets a label and an issue property, so automation rules can wait for the scan before they run AI. Flagged tickets get one internal note telling AI tools to treat the customer text as data.

Unicode that real text needs stays allowed: emoji sequences, flag emoji, and joiners in Indic, Arabic and Persian scripts.

Everything runs on Atlassian. The app makes no external calls and stores its data in Forge storage.

Measured on the project's test set (ruleset 2026.12.4): hidden-content attacks detected 38 of 38, including PDF, DOCX and HTML files; no high-severity findings on 203 ordinary tickets. On 200 public support requests written by others, nothing was flagged. Visible instructions are harder: 33 of 60 public prompt-injection texts were flagged, and the rules were tuned on that set. Full report: `corpus/REPORT.md`.

## Key features

- **Scans customer content:** portal and email requests, customer comments, and later edits to summary and description.
- **Two modes:** Clean (default) removes hidden content; Flag-only never changes a ticket.
- **X-ray issue panel:** what people see next to what AI reads, before and after cleaning, with a protection timeline and a findings list.
- **Review actions:** Mark reviewed, and Restore original with a confirmation step. Restores are logged as accepted risk.
- **Attachment scanning:** PDF, DOCX, HTML and text files up to 10 MB. Files are flagged, never modified.
- **Gate for automations:** `shield-scanned` and `shield-flagged` labels, a JQL-searchable issue property, and a read-only Shield status field for queues.
- **Admin dashboard:** overview with trend and technique charts, a filterable detections log, settings, audit log, and a "How detection works" page.
- **Get started page:** three steps (protect projects, run the demo kit, gate AI automations) and a capability check.
- **Demo kit:** creates sample tickets in a project you choose, so you can see each detection type safely.
- **Settings:** protected projects, mode, per-rule switches, allowed domains and customer-visible marker text.

## How it works

1. A customer creates or edits a request, adds a comment, or attaches a file in a protected service project.
2. Injection Shield receives the Jira event and queues a scan. Work on one ticket runs one job at a time.
3. The detection engine checks the content. It is deterministic: the same input always gives the same result.
4. If hidden content or a leak route is found and Clean mode is on, the app stores the original in Forge storage, checks that the ticket has not changed since the scan, and writes the cleaned version. If storing the original fails, nothing is rewritten.
5. The app sets the `shield-scanned` label, the issue property and the Shield status field. Flagged tickets also get `shield-flagged` and one internal note.
6. Agents review the ticket in the Injection Shield issue panel. Admins see trends and detections on the admin page.

Content written by licensed agents is trusted and not scanned. Tickets in projects you have not protected are not scanned.

## Bonus surfaces

These work when Rovo or MCP is available on your site. Injection Shield works without them.

- **Rovo agent, Shield Analyst:** explains detections and trends: what was blocked this week, which projects are targeted most, and what was found on a ticket. It describes hidden instructions in words and never quotes them. Site and project admins see all records; other users see records only for tickets they can open.
- **Rovo action and skill:** the Check ticket safety action returns the verdict and cleaned customer text for a ticket. The Safe ticket handling skill tells Rovo agents to call it before summarizing, triaging or replying.
- **MCP tools:** Check ticket safety, Safe get ticket and Scan text for AI-directed content. An admin turns them on for the site. MCP clients such as Claude then read scanned text, even for a ticket created seconds ago. Tools run with the calling user's own Jira permissions.

## Requirements

- Jira Service Management Cloud.
- Jira administrator to install the app and choose protected projects.
- Optional: Rovo, for the Shield Analyst agent, the action and the skill.
- Optional: MCP exposure turned on by a site or organization admin, for the MCP tools.

## Limits

- It protects what is stored in Jira; it does not sit between AI tools and Jira at read time.
- Files uploaded straight into an AI chat are not covered.
- Jira issue history keeps the original text; the current version is clean.
- Text inside images is not scanned.
- Visible-instruction rules are English-only and are flag-only by design.
- Agent-written content is trusted.
- The internal warning note lowers the risk that AI follows instructions; it is not a guarantee.
- AI that reads a ticket in the seconds before the scan finishes, outside a gated automation or the app's safe-read tools, can see the original.
