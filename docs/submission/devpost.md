# Devpost submission text (paste-ready)

Fill in the two placeholders on Devpost only: `<installation link>` and `<YouTube URL>`. Never
commit them here.

Structure follows the Codegeist 2025 first-place write-ups (Frank., FleetOps, Secure Notes for
Jira). What they share:
- the standard Devpost sections, opening with a concrete problem story;
- short bold sub-headings with bullets inside each section;
- "who uses it and what they see";
- named design principles;
- the build described layer by layer;
- an explicit "Runs on Atlassian";
- example questions for the Rovo agent;
- a "please read" setup section for judges inside the description;
- a bonus-prize section;
- many specific "Built with" tags.

## Project name

Injection Shield

## Elevator pitch (≤ 200 characters)

Customer text stays data. AI stays on task. Finds and removes hidden AI instructions in Jira
Service Management tickets before Rovo, MCP clients or automations read them.

## Category and bonus prizes

- Category: **Apps for Business Teams**
- Bonus prizes:
  - **Best Marketplace published app:** review ticket https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447;
  - **Best Agents (Rovo);**
  - **Best app with Atlassian MCP.**

---

## About the project (paste from here)

### Inspiration

A help desk is the one door into a company that anyone on the internet can open. A customer
writes "Password reset link not working", an agent asks Rovo to summarize the ticket, a
developer pulls it into Claude through MCP, and an automation drafts a reply. Four AI readers,
one ticket.

Now imagine the same ticket carries a second sentence written in invisible Unicode characters,
telling the AI to collect other customers' details and post them in a public reply. The agent
sees a normal request. Every AI that reads the ticket sees the extra instruction.

This is prompt injection, an industry-wide problem for every AI client that reads untrusted
text: Claude, Cursor, Copilot and Rovo alike. Public security research has shown hidden Unicode
"smuggling", zero-width text and image links that leak data when an AI renders its answer. Help
desks are the most exposed place in a company, because customer text is untrusted by
definition.

Rovo and MCP bring powerful AI into the help desk. I wanted support teams to switch them on
with confidence, without asking agents to spot characters nobody can see.

The design follows three principles:
- **Clean at the source:** protect what is stored in Jira, so every AI path (Rovo, MCP clients,
  automations) gets the same safe text.
- **Nothing is lost:** store the original before any change; agents can review and restore it.
  Visible text is never rewritten.
- **Runs on Atlassian:** no outside calls, no outside AI, no data leaving the site.

---

### What it does

Injection Shield checks every customer-written request, comment, chosen custom field and
attachment in the service projects you protect, within seconds of the change.

**For support agents: the X-ray panel**
- **"What people see" next to "What AI reads"** on every protected ticket. Hidden characters are
  shown as visible tokens such as `⟦U+E0041⟧`, never rendered.
- A **protection timeline** and a findings list, with the technique, severity and where it was
  found.
- **Restore original** (with confirmation) and **Mark reviewed**, both recorded in the audit log.
- **Ask Shield Analyst** opens the Rovo agent with the ticket in context.

**What happens to a ticket**

| Found | Clean mode (default) | Flag-only mode |
| --- | --- | --- |
| Hidden instructions (Unicode tags, zero-width, bidi, hidden formatting) | Removed, original stored | Labelled + internal note |
| Leak routes (hidden image or link that sends data out) | Removed, original stored | Labelled + internal note |
| Visible orders to an AI ("ignore previous instructions…") | Flagged for a person, never rewritten | Flagged |
| Attachments (PDF, DOCX, HTML, text ≤ 10 MB) | Flagged; files are never modified | Flagged |

**Hidden content spreads: contamination trace**
- When a ticket had hidden content, Shield looks for copies in linked tickets and through Jira
  search.
- Copies in protected projects are cleaned. Copies elsewhere get a label, and the panel shows
  "Copied hidden content found" with the original's key.

**For AI tools: built for Rovo and MCP**
- **Rovo action `shield-check-ticket`:** returns `safeToActOn` and the cleaned text. Any agent
  can call it.
- **Rovo skill "Safe ticket handling":** tells any agent to check a ticket first and treat
  customer text as data.
- **Shield Analyst agent.** Try asking:
  - "Is SUP-12 safe to summarize?"
  - "What did Injection Shield catch this week?"
  - "Which projects are targeted most?"
  - "Explain the finding on this ticket."
- **MCP tools:** safe get ticket, check ticket and scan text, so Claude, Cursor and other clients
  get scanned ticket text and a verdict, never the hidden payload.

**For admins**
- **Get started:**
  - three steps: protect projects, run the demo kit, gate AI automations;
  - a capability check for the Shield status field, Rovo and MCP.
- **Overview:** trend and technique charts.
- **Detections:** a filterable log with **CSV export**.
- **Audit log.**
- **Settings:**
  - Clean or Flag-only mode;
  - rule switches and allowed domains;
  - data retention (7–365 days);
  - **Scan recent tickets** (up to 30 days back);
  - **More to scan** (text custom fields; optional agent-written content, flag only).
- **Automation gate:**
  - labels, a JQL-searchable property and a read-only **Shield status** field;
  - AI automation steps run only on scanned, safe tickets;
  - queues can show the verdict as a column.

---

### How I built it

Injection Shield is built entirely on Forge and **Runs on Atlassian**: no `fetch` to outside
hosts, no remote back end, no outside AI. All data stays in Forge storage on the customer's
site.

**Detection engine (pure TypeScript)**
- **Deterministic:** no Forge APIs, network, clock or randomness, so the same input always gives
  the same result.
- **Four layers:**
  - document structure (ADF marks, links, images, link titles);
  - Unicode (tag characters, zero-width, bidi controls, variation selectors, fillers, look-alikes);
  - file forensics (PDF, DOCX, HTML);
  - language patterns for visible instructions.
- Every regex is bounded and tested against 100 KB adversarial input.

**Event pipeline**
- **Triggers:** issue created, updated, commented and deleted; attachment created.
- **Forge queues** with one job at a time per ticket (concurrency key per issue), retries, and a
  `shield-error` label when a scan keeps failing.
- **Safe writes:**
  - store the original first; if that fails, nothing is rewritten;
  - re-check the content hash before writing, because Jira may have changed during the scan.
- Large originals are split into chunks. Attachments are never modified.

**Storage**
- **Forge KVS:** ticket state, originals, findings and copy traces.
- **Custom entities with indexes:** scan records and the audit log.
- **Daily scheduled trigger:** retention purge; deleting a ticket removes all its data.

**Frontend**
- **Forge Custom UI:** React and Vite apps for the issue panel, the admin page and Get started,
  sharing one component package.
- **Look:** Atlassian Design System components, design tokens only, full light and dark theme.
- **Untrusted text** is rendered only as escaped text nodes; `dangerouslySetInnerHTML` is banned
  by lint.
- **Issue status lozenge:** native dynamic properties.

**Rovo and MCP**
- **Modules:** six `action` modules, one `rovo:skill`, the `rovo:agent` Shield Analyst and a
  `rovo:mcp` server with three tools.
- **Authorization:** every call runs as the invoking user (`asUser()`).
- **Inputs:** model inputs are validated before any Jira call.

**Quality**
- 718 unit tests and 94% line coverage.
- CodeQL on every push, dead-code checks and a pre-commit lint.
- A measured corpus: 47 attacks, 203 benign tickets, 30 tricky look-alikes, plus 260 external
  samples.
- In the repo: threat model, architecture, detection docs and a security checklist.

---

### Challenges I ran into

**Telling attacks from real languages**
- Zero-width joiners are required in emoji, Devanagari and Persian; bidi marks in Arabic and
  Hebrew; variation selectors in CJK.
- 30 "tricky" fixtures make sure those stay clean while the same characters used to hide text
  are caught.

**Cleaning without losing anything**
- A scan can race a customer's edit, so every write re-checks a content hash.
- Originals larger than one storage value are split into chunks.
- Restoring is audited as an accepted risk.

**Model-driven inputs**
- Rovo and MCP inputs come from a model and can be wrong or invented.
- Every tool validates keys, returns `not-found-or-no-access` for tickets the user can't see,
  and never returns the hidden payload, even when asked to explain it.

**Two installs, one site**
- MCP calls on a site with both Jira and Confluence installs ran in the empty Confluence
  installation.
- Safe reads now fail closed when scan data is missing.

---

### Accomplishments that I'm proud of

- **100% of hidden-content attacks detected** (38/38), with **0 false positives on 203 benign
  tickets**. Measured, reproducible, and published in the repo.
- **One shield for every AI path:** Rovo agents, MCP clients and Jira Automation all get the same
  protected text.
- **The X-ray view:** making invisible text visible changes how agents understand the risk in
  seconds.
- **Ready for customers:**
  - submitted to the Marketplace, with the security questionnaire done;
  - Runs on Atlassian eligible;
  - privacy policy with retention.
- **First value in minutes:** the demo kit shows every detection type on safe sample tickets.

---

### What I learned

- The safest place to stop prompt injection in a help desk is where the text enters, not inside
  each AI tool.
- Security rules must respect real languages; a measured "tricky" corpus is worth as much as an
  attack corpus.
- Agents trust what they can see: showing "what AI reads" works better than a warning badge.
- For Rovo and MCP, the tool output matters as much as the model: never hand the model the
  payload, even to explain it.

---

### What's next for Injection Shield

- **Marketplace:** make the listing public after Atlassian's review and work with early support
  teams.
- **Confluence:** scan knowledge base pages that agents and Rovo cite.
- **More languages** for visible-instruction rules.
- **Teamwork Graph:** trace copies across products.
- **Optional AI second opinion** using Atlassian-hosted Forge LLMs for borderline wording.

---

### How to install and test (please read)

1. Open the **installation link** and install on a Jira Service Management Cloud site, choosing
   **Jira** only.
2. Go to **Settings → Apps → Injection Shield**:
   - **Settings** tab: protect a service project;
   - **Demo kit** tab: choose that project, click **Create demo tickets**;
   - wait about a minute.
3. Open the five demo tickets and the **Injection Shield** panel on each:
   - two are cleaned;
   - one is flagged;
   - one is clean;
   - one is a traced copy.
4. Optional:
   - ask **Shield Analyst** in Rovo chat;
   - turn on MCP exposure and call the tools from Claude Code.

Full steps: https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/submission/testing-instructions.md

No Rovo on your site? Email injectionshield.support@gmail.com for access to a hosted demo site
with Rovo and demo data.

---

### Bonus prizes

- **Best Marketplace published app:**
  - submitted for listing; review ticket ECOHELP-196447;
  - Runs on Atlassian;
  - five scopes;
  - security questionnaire complete.
- **Best Agents (Rovo):**
  - the reusable `shield-check-ticket` action and "Safe ticket handling" skill, which any agent
    can invoke;
  - the Shield Analyst agent with four actions.
- **Best app with Atlassian MCP:**
  - a `rovo:mcp` server with safe get ticket, check ticket and scan text;
  - runs as the signed-in user and never returns a hidden payload;
  - the skill file can be added to third-party agents.

(End of description.)

---

## Built with (tags)

atlassian-forge, forge-custom-ui, forge-functions, forge-queues, forge-triggers,
forge-scheduled-triggers, forge-kvs, forge-custom-entities, forge-rovo-agent,
forge-rovo-actions, rovo-skill, rovo-mcp, atlassian-design-system, jira-service-management,
jira-custom-fields, jira-entity-properties, jql, runs-on-atlassian, react, vite, typescript,
unicode, adf, pdf-parsing, docx-parsing, vitest, codeql

## Try it out (links)

- Code: https://github.com/AmalRaj04/Injection-Shield
- Marketplace review ticket: https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447
- Video: `<YouTube URL>`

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
- `trigger`: issue created, updated, commented and deleted; attachment created;
- `consumer`: queues for scans, attachments and backfill;
- `scheduledTrigger`: daily retention purge;
- `action`: six Rovo actions;
- `rovo:skill`, `rovo:agent` (Shield Analyst) and `rovo:mcp` (three MCP tools);
- Forge KVS and custom entities for storage.

**Bonus write-ups:** paste one per selected prize.
- Marketplace: [bonus-marketplace.md](bonus-marketplace.md)
- Rovo: [bonus-rovo.md](bonus-rovo.md)
- MCP: [bonus-mcp.md](bonus-mcp.md)
