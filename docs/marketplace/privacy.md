# Privacy policy and data handling — Injection Shield

Effective date: 2026-12-13

## Summary

- Injection Shield runs entirely on Atlassian Forge. It makes no external network calls and sends no data outside Atlassian.
- It stores its data in Forge storage on your site's installation.
- It does not log ticket text.
- It does not call any AI model. The optional Rovo agent and Rovo action run inside Rovo on your site.

## What the app reads

In service projects that an admin has chosen to protect, the app reads:

- Summary and description of requests written by customers.
- Customer comments.
- Text custom fields that an admin has chosen to scan.
- Customer attachments of supported types (PDF, DOCX, HTML, text), up to 10 MB.
- The author's account id and whether that person is an agent in the project, to decide whether content is trusted.

Content written by licensed agents is not scanned, unless an admin turns on "Also scan content written by agents" (agent content is then flagged only, never changed). Projects that are not protected are not scanned.

When hidden content is found, the app also searches the site for copies of it: tickets linked to it (issue links and web links to other tickets) and tickets found by a Jira search for short phrases of the ticket's visible text. It reads only tickets the app can see.

An admin can ask the app to scan tickets of a protected project changed in the last 1 to 30 days (up to 500 tickets).

## What the app stores (Forge storage)

| Data | What it holds | Why |
| --- | --- | --- |
| Originals | The exact content of a field or comment before the app rewrote it | So an agent can review and restore it. Stored before any rewrite; if storing fails, nothing is rewritten. |
| Ticket scan state | Per ticket: verdict per source, content hashes, finding counts, rule ids, source labels ("Description", "Comment", or the attachment file name) and the author's account id. Display names are never stored; the issue panel looks them up when it is shown | To show the issue panel and to avoid scanning the same content twice |
| Findings | Per source: rule, severity, position, the hidden characters as escaped code points, and the decoded text of a hidden instruction (up to 200 KB of findings per source) | To show the X-ray view to agents |
| Attachment excerpts | For flagged files: up to 5 short regions around findings (about 300 characters of each hidden part) | To show the attachment X-ray without opening the file again. The file itself is never changed or copied. |
| Scan records | Issue id and key, project key, verdict, action, severity, rule ids, finding count, author trust level, trigger, engine and ruleset versions, duration, time. No ticket text. | Admin dashboard, detection log and Shield Analyst statistics |
| Copy traces | Per ticket with hidden content: the keys of tickets where a copy was found, how it matched and when. No ticket text | To show where hidden content spread |
| Scan-recent-tickets runs | Project key, number of days, counts of tickets and queued scans, start and end time | To show progress on the admin page |
| Audit events | Event type (restore, mark reviewed, settings change, demo run, scan of recent tickets, retention purge), the acting user's account id, issue id, time and a short details object | Accountability for actions that change protection |
| Settings | Protected projects, mode, rule switches, allowed domains, marker text, retention days | App configuration |
| Account trust cache | Account id and whether it is an agent in a project, refreshed after 24 hours | Fewer Jira permission lookups |

The app does not store API tokens or passwords. It needs none.

## What the app writes to Jira

On protected tickets the app may write:

- The cleaned version of a field or comment (Clean mode only). Visible text is not rewritten; hidden content is removed and replaced by a short marker.
- Labels `shield-scanned`, `shield-flagged` and `shield-error`.
- An issue property `injection-shield` with status, verdict, finding count and scan time.
- In projects that are not protected: the label `shield-copy-found` and an issue property `injection-shield-copy` with the key of the original ticket, when a copy of hidden content is found there. That text is not changed.
- The read-only Shield status field.
- One internal note on flagged tickets. Internal notes are not shown to customers. The note lists finding types, never the hidden text.

These stay in Jira like any other ticket data.

## Retention

- Originals, finding details, copy traces and scan records are removed automatically once they are older than the Data retention setting (7 to 365 days; default 90). A daily job does this.
- Audit events are kept for one year, then removed by the same job.
- When a ticket is deleted, everything the app stored for it is removed.
- Settings and the account trust cache (refreshed after 24 hours) are kept while the app is installed.
- To remove stored data sooner, uninstall the app (see below) or contact injectionshield.support@gmail.com.

## No egress

- No `fetch` to outside hosts, no remote back ends, no external AI services.
- All processing, including PDF and DOCX parsing, happens inside the Forge function.
- The app is built to qualify for the Runs on Atlassian programme.

## No logging of ticket content

App logs contain only ids, rule ids, counts, verdicts and timings. They never contain ticket text, decoded hidden text, URLs, host names, file names, display names or email addresses. A typed logging helper allows only these fields.

## Who can see what

| Who | Can see or do |
| --- | --- |
| Customers (portal users) | Nothing from the app, except the short marker where hidden content was removed. The issue panel and internal note are not shown to them. |
| Agents and other users who can open the ticket | The issue panel for that ticket: verdict, findings and the X-ray view, including the decoded preview of hidden text. Every call is checked against the user's own Jira permissions. |
| Users with Edit issues permission | Restore original and Mark reviewed on that ticket. |
| Jira administrators | The admin page and Get started page: dashboard, detection log, settings, audit log, demo kit. |
| Rovo and MCP users | Only tickets they can open in Jira. Actions return cleaned text and finding summaries, never the hidden text. Shield Analyst statistics are full for Jira admins and for project admins of the filtered project; other users get records only for tickets they can open. |

## Uninstall and deletion

- After uninstall, the app stops reading and writing tickets.
- Data in Forge storage is deleted by Atlassian under its Forge data lifecycle: after uninstall it is soft-deleted and can be recovered for 28 days, then removed under Atlassian's data retention policy ([Forge hosted storage data lifecycle](https://developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/)).
- Labels, the issue property, internal notes and cleaned text already written to tickets stay in Jira. Admins can remove them with normal Jira tools.
- To restore a ticket's original text, use Restore original in the issue panel before uninstalling.
- To ask for deletion of your data sooner, contact injectionshield.support@gmail.com.

## Contact

Privacy questions: injectionshield.support@gmail.com
