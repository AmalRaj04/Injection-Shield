# Injection Shield — Project Concept

Dec 5, 2026 · @Amal Raj A

## Summary

Injection Shield is a Forge app for Jira Service Management that checks and cleans every customer-written request, comment and attachment before any AI reads it.

**Pitch:** Your help desk is a public inbox into your internal AI. Injection Shield makes sure what comes in through it is treated as data, never as instructions.

- **Entry:** Codegeist 2026, Apps for Business Teams (support teams)
- **Bonus target:** Best Marketplace published app
- **Builder:** solo
- **Deadline:** December 22, 2026, 12:00 pm PST

## Problem

Anyone on the internet who can reach a support portal or support email can put text into Jira, and AI with internal access reads that text later.

That AI is Rovo, a Rovo agent that sorts tickets, or a support engineer asking Claude or Cursor to summarize the queue through Atlassian's MCP server. If the customer's text contains hidden instructions, the AI may follow them with the engineer's permissions.

**The attack is proven and public:**

- **JSM to MCP (2025):** Cato Networks showed an anonymous attacker submitting a support ticket with a prompt injection. An engineer's AI followed it and wrote internal data back into the attacker's ticket. ([Cato CTRL](https://www.catonetworks.com/?p=128669))
- **Jira to Cursor (2025):** a malicious Jira ticket made the Cursor agent leak credentials once a developer pointed it at the ticket. ([Snyk Labs](https://labs.snyk.io/resources/cursor-jira-mcp-vulnerability-explained/))
- **Rovo (2026):** two research teams disclosed separate injection paths against Rovo, both able to exfiltrate Jira and Confluence data. One used white-on-white text in a PDF. ([Cloud Security Alliance](https://labs.cloudsecurityalliance.org/research/csa-research-note-atlassian-rovo-prompt-injection-data-exfil/))

**Why it matters now:** Rovo is enabled by default on Standard, Premium and Enterprise plans, so every JSM team that uses AI has this exposure ([CSA](https://labs.cloudsecurityalliance.org/research/csa-research-note-atlassian-rovo-prompt-injection-exfiltrati/)).

**The gap:** existing security apps check what leaves the company, such as leaked secrets. Nothing checks incoming customer text for instructions aimed at AI.

## Target user

The primary user is the Jira admin or support lead who runs a JSM help desk and has turned on AI.

| Who | What they need |
| --- | --- |
| Jira / JSM admin | Confidence that turning on Rovo and MCP does not open a door to anonymous attackers |
| Support lead | Clear, low-noise alerts that do not slow the queue |
| Support agent | To see at a glance whether a ticket was cleaned, and to restore it in one click if it was wrong |

**The moment it goes wrong:** an agent asks AI to "summarize my open tickets" on a busy Monday. One ticket from an unknown customer contains a hidden instruction. The AI quietly posts internal details into a public reply, and nobody notices until the customer has them.

## Solution

Injection Shield's core job is to make hidden text visible. An attacker needs the human to miss the payload while the AI reads it, and hiding text always needs a mechanism that can be detected. Visible suspicious text is flagged for a person, never silently rewritten.

### What counts as untrusted

Content written by customers and other unlicensed users: portal requests, emailed requests, their comments, later edits to any of these, and their attachments. Agents' own content is not scanned by default; admins can turn that on.

### Detection and action, by confidence

| Tier | What it finds | Confidence | Default action |
| --- | --- | --- | --- |
| Hidden text | Unicode tag characters ("ASCII smuggling"), clusters of zero-width characters, bidirectional overrides, white or hidden formatting where the channel keeps it | High: almost no legitimate use | Remove automatically; the text a person sees is unchanged |
| Data-leak routes | Images and links to domains not on the allow list, with long or encoded query strings | High | Turn the image into plain link text, URL still readable |
| Instructions aimed at AI | Phrases such as "ignore previous instructions", fake system or role tags | Medium: real tickets can quote these | Flag only: label and internal warning note, no rewrite |
| Attachments | Any of the above in text extracted from PDF, DOCX and TXT files | As above | Flag only: the file is never changed |

Unicode that real text needs stays allowed: zero-width joiners inside emoji sequences, joiners in Indic and Arabic scripts, and the tag characters inside subdivision flag emoji.

### Warning note for AI tools

Every flagged ticket gets an internal note saying it contains text that tries to instruct AI tools and must be treated as data. AI tools that summarize the ticket read this note too. It lowers the risk; it does not guarantee every model obeys it.

### Scan status for automations

Each scanned ticket gets a `shield-scanned` label. Automation rules that run AI on new tickets wait for this label, so AI never reads a ticket before the scan finishes.

### Review

- **Issue panel:** original and cleaned text side by side, with Confirm and Restore. Restore asks for confirmation and is logged as an accepted risk.
- **Admin page:** detection log, rule settings, allowed domains, mode and an export.

### Two modes

- **Clean mode (default):** hidden text removed, leak routes disabled, everything else flagged.
- **Flag-only mode:** nothing is changed, for teams whose support records must stay exactly as received.

## Scope

Version 1 covers JSM intake only. Anything added just to use a technology is out.

| Area | Status | Reason |
| --- | --- | --- |
| JSM requests, comments, email requests, and later edits to them | In | An attacker can submit clean text and edit it later |
| Attachments (PDF, DOCX, TXT text) | In, flag only | Files are records; they are never modified |
| Scan of tickets from the last 90 days | In | Covers content from before install, within rate limits |
| Issue panel, admin page, scan-status label | In | The screens and the gate people need |
| Confluence pages and attachments | Stretch | Only if JSM is finished early |
| Instruction phrases in languages other than English | Out for v1 | Hidden-text detection works in any language; phrase rules are English only |
| Text inside images | Out | Needs OCR; stated as a limit |
| Teamwork Graph, own MCP server | Out | Cleaning at the source already protects every reader, including Claude through Atlassian's MCP |
| LLM as the main detector | Out | Costs money, is not deterministic, and can itself be injected |
| Secret scanning | Out | Already 10+ apps on the Marketplace; blurs the story |

## How it works on Forge

&#91;embedded content: Injection Shield data flow on Forge\]

A ticket with no findings only gets the scan-status label. In a flagged ticket, hidden text and leak routes are removed in place, so Rovo and any MCP client read clean text; visible suspicious text is flagged, not rewritten. The original always waits in Forge storage for review.

| Forge piece | Used for |
| --- | --- |
| Product event triggers (issue created and updated, comment created and updated, attachment created) | Scan new and edited customer content; events caused by the app itself are skipped |
| Async events | Extract and scan attachment text, and the 90-day backfill, within time limits |
| Forge storage | Originals, findings log, rule settings |
| Jira issue panel | Side-by-side review with Confirm and Restore |
| Jira admin page | Detection log, rules, allowed domains, mode, export |

Everything runs on Atlassian's infrastructure, and no data leaves it.

## Hackathon fit

Injection Shield meets every Codegeist 2026 requirement using JSM alone, and aims for one category prize plus one bonus prize.

- **Category:** Apps for Business Teams, which names support teams explicitly.
- **Bonus:** Best Marketplace published app (a listing link or a Marketplace review ticket counts). One entry can win one category prize and one bonus prize.
- **Platform requirement:** a Forge app integrating with at least one of Jira, JSM, Confluence, Bitbucket, Teamwork Graph or Rovo. JSM satisfies it.
- **Submission:** installation link, setup instructions, a public YouTube video under 5 minutes, and a text description. A code repository is not required.

| Judging criterion (20% each) | How Injection Shield answers it |
| --- | --- |
| Technical implementation: no shallow wrappers | A real detection engine on Jira's document format and attachments, reversible cleaning, and a measured test set |
| Design: a complete product | Two focused screens: issue panel and admin page |
| Impact | Every JSM team with Rovo or MCP turned on |
| Innovation | No direct competitor found on the Marketplace |
| Presentation | A live attack-and-defense demo with measured results |

Rules: [codegeist2026.devpost.com/rules](https://codegeist2026.devpost.com/rules)

## Competitive landscape

A Marketplace search on December 5, 2026 found no app that checks incoming support content for instructions aimed at AI. Search can miss apps, so this is "very likely open", not certain.

| Nearest app | What it does | Why it is different |
| --- | --- | --- |
| [Secret Sentinel](https://marketplace.atlassian.com/apps/1051006300/secret-sentinel-password-leak-scanner-for-jira) and other secret scanners | Find and redact leaked passwords and API keys | Protect what goes out; Injection Shield protects what comes in |
| [Agent Ready](https://marketplace.atlassian.com/apps/1723229974/agent-ready-acceptance-criteria-checks-for-ai-coding-agents) | Checks coding tickets before an AI coding agent picks them up; hidden instructions are one rule among many | Aimed at development tickets, not public support intake |
| Atlassian's own security work | Fixes in Rovo itself | Injection Shield adds a defense layer at the content source; it does not replace platform fixes |

## Demo script

The video shows a real attack succeeding, then failing once Injection Shield is installed, in under 5 minutes.

1. **The threat (30 s):** the public research and the line "your help desk is a public inbox into your internal AI".
2. **The attack (60 s):** a "customer" submits a normal-looking ticket with a hidden instruction. A support engineer asks Claude, through Atlassian's MCP server, to summarize the queue. The AI posts internal data as a public reply the customer can see.
3. **The defense (60 s):** with Injection Shield installed, the same ticket is flagged on arrival, the hidden text shows in red, the summary comes back clean, and nothing leaks.
4. **The proof (45 s):** detection rate and false-positive rate on the test set.
5. **The admin view (45 s):** the detection log, and restoring a false positive in one click.

All demo data stays inside the test site. Record the "before" run in advance: modern models sometimes resist injections, so a live attempt can fail. If the model refuses, show what the payload tried to make it do.

## Validation plan

Injection Shield proves itself with numbers from a fixed test set, not just a demo. This is the main evidence for the technical-implementation score.

| Test set | Size | Source | What it measures |
| --- | --- | --- | --- |
| Attack payloads | about 40 | Techniques from public research: tag characters, zero-width text, bidirectional overrides, markdown image leaks, instruction phrases, attachment text | Detection rate |
| Normal support tickets | about 200 | Public or synthetic support tickets in many styles | False-positive rate |
| Tricky normal text | about 30 | Emoji sequences, flag emoji, Hindi, Tamil and Arabic text, tickets that quote "ignore previous instructions" while reporting a real problem | False positives where they are most likely |

- **Target:** report both numbers honestly in the submission and video. No target is fixed until the first run.
- **Regression:** the test set runs as automated tests on every change.
- **Evasion:** note in the write-up which payloads still get through.

## Known gaps and limits

A self-review found 14 gaps. Eight are fixed in the design; six are stated limits that do not undo the core value.

| Gap | Status | Handling |
| --- | --- | --- |
| AI reads a ticket before the scan finishes (triggers run seconds after creation) | Fixed for automations | Automations wait for the `shield-scanned` label; a person calling AI within those seconds is a stated limit |
| Attacker submits clean text, then edits it | Fixed | Edits to requests and comments are scanned too |
| False positives on real Unicode (emoji, Indic and Arabic scripts) | Fixed | Context-aware allow rules, plus a test set of exactly these cases |
| Rewriting a customer's words alters the support record | Fixed | Only invisible content is removed by default; visible text is never rewritten; flag-only mode; originals kept |
| Restoring brings the payload back | Fixed | Restore needs confirmation and is logged as an accepted risk |
| The app's own edits trigger new scans | Fixed | Events caused by the app are skipped |
| Some hiding tricks may not survive JSM's portal or email conversion | Fixed by checking | A day-1 survival matrix tests each trick on each channel; only tricks that survive are claimed |
| Attachments could be "cleaned" and lose evidence | Fixed | Attachments are flagged, never modified |
| Phrase rules are easy to evade by rewording or another language | Limit | Phrase rules are best effort and flag-only; hidden-text detection, the core, does not depend on wording |
| Rovo itself is not intercepted; files uploaded straight to Rovo chat are not covered | Limit | Injection Shield protects content stored in Jira |
| Jira issue history keeps the original text | Limit | The current version is clean; AI tools rarely read history |
| Text inside images, which vision models can read | Limit | Out of scope for v1 |
| Insider or compromised agent accounts | Limit | Agent content is trusted by default; admins can turn on scanning for it |
| The warning note may not stop every model | Limit | It lowers the risk; no guarantee |

**Why platform fixes do not remove the need:** Atlassian can harden Rovo, but content attacks also hit Claude, Cursor, Copilot and custom agents reading Jira through MCP or the API. Cleaning at the source protects all of them.

**Build risks, checked on days 1 and 2 before anything else:**

- [ ] Survival matrix: which hiding tricks survive the portal, email and REST API channels
- [ ] Forge triggers fire for portal and email requests, customer comments and edits
- [ ] The app can rewrite a description and a comment, and can tell its own edits apart
- [ ] Attachment text can be extracted within Forge time and memory limits
- [ ] The pre-recorded "before" attack works against at least one AI client

## 17-day plan

&#91;embedded content: 17-day build plan\]

Feasibility checks come first: if a trigger or rewrite does not work as expected, the scope changes before any UI is built.

## Sources

- [Codegeist 2026 overview](https://codegeist2026.devpost.com/) and [rules](https://codegeist2026.devpost.com/rules)
- [Cato CTRL: prompt injection via Jira Service Management and Atlassian MCP](https://www.catonetworks.com/?p=128669)
- [Snyk Labs: Cursor and Jira MCP vulnerability](https://labs.snyk.io/resources/cursor-jira-mcp-vulnerability-explained/)
- [Cloud Security Alliance: Rovo prompt injection, Jira and Confluence data at risk](https://labs.cloudsecurityalliance.org/research/csa-research-note-atlassian-rovo-prompt-injection-data-exfil/)
- [Cloud Security Alliance: Rovo prompt injection exposes enterprise data](https://labs.cloudsecurityalliance.org/research/csa-research-note-atlassian-rovo-prompt-injection-exfiltrati/)
- [Secret Sentinel on the Marketplace](https://marketplace.atlassian.com/apps/1051006300/secret-sentinel-password-leak-scanner-for-jira)
- [Agent Ready on the Marketplace](https://marketplace.atlassian.com/apps/1723229974/agent-ready-acceptance-criteria-checks-for-ai-coding-agents)
