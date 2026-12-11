# Support and documentation — Injection Shield

Placeholder to fill before submitting: `SUPPORT_EMAIL`.

## Getting help

- Email: `SUPPORT_EMAIL`
- Documentation: https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/marketplace/support.md
- We aim to reply within 2 business days.

When you write, include your site URL, the ticket key and what you expected. Do not paste ticket text or attachments that contain customer data.

## Get started (about 10 minutes)

You need to be a Jira administrator.

1. Install Injection Shield from the Marketplace.
2. Open **⚙ Settings → Apps → Manage apps**, find Injection Shield, and open **Get started**.
3. **Protect projects.** Choose the service projects to protect. Nothing is scanned until you do.
4. **Run the demo kit.** Pick a project. The app creates sample tickets labelled `shield-demo` that show each detection type. Open one and look at the Injection Shield panel.
5. **Gate AI automations.** Copy the JQL condition from Get started into each automation rule that runs AI on new tickets. The rule then waits until the scan is done and the ticket is safe. Create the queue "Flagged by Injection Shield" with the queue JQL shown on the page.
6. Tick "I've set up the condition and the queue".

The capability check on the same page shows whether service projects, protected projects, recent scans, the Shield status field and Rovo are present.

## Where things are

| Page | Path | Who |
| --- | --- | --- |
| Get started | ⚙ Settings → Apps → Manage apps → Injection Shield → Get started | Jira admins |
| Admin page | ⚙ Settings → Apps → Injection Shield | Jira admins |
| Issue panel | Open a ticket; select **Injection Shield** in the right-hand column | Agents |
| Shield Analyst | Rovo chat → Agents → Shield Analyst (when Rovo is on your site) | Rovo users |

The admin page has six tabs: Overview, Detections, Settings, Demo kit, Audit, and How detection works.

## Common tasks

**Review a flagged ticket.** Open the ticket and the Injection Shield panel. The status card and "What was found" say what was hidden and what it tries to do; **Show hidden text** reveals the decoded text. Open **Details** to compare "What AI reads" with "What people see", switch between **As received** and **Now**, and see the findings and timeline. When you have checked it, select **Mark reviewed**.

**Undo a cleaning.** Open **Details**, select **Restore original…** and confirm. This puts the hidden content back where AI tools can read it, and it is logged as an accepted risk. You need permission to edit the ticket.

**Review a flagged attachment.** Open **Details** to see short parts of the file around each finding. The file is never changed. Select **Mark reviewed** when done.

**Stop changing tickets.** Admin page → Settings → choose **Flag-only**. Tickets are then labelled and noted but never edited.

**Allow a domain.** Admin page → Settings → Allowed domains. Images and links on these domains are never removed.

**Use from Claude or another MCP client.** A site or organization admin opens admin.atlassian.com → Apps → Sites → your site → Connected apps → Injection Shield and turns on the tools `shield-check-ticket`, `shield-safe-get-ticket` and `shield-scan-text`. Get started shows the connection command for your site.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| Panel shows "Not scanned" | Is the project protected? Scans start when a customer creates or edits content. |
| Panel shows "Team-written" | All content so far came from agents or apps, which are not scanned. Customer comments and attachments are scanned as they arrive. |
| Panel shows "Scanning" for more than a few minutes | Jira events can take up to about 3 minutes to arrive. Refresh the ticket. |
| `shield-error` label | A scan failed after retries. Gated automations will not run on the ticket. Edit the ticket or contact support. |
| Attachment shown as not scanned | Only PDF, DOCX, HTML and text files up to 10 MB are scanned. Images are not scanned. |
| A link or image was removed by mistake | Add its domain to Allowed domains, then restore the original from the panel. |
| Shield Analyst is missing | Rovo must be on your site. The panel then shows **Ask Shield Analyst**; otherwise it shows **Copy question for AI**. |

## Limits

- It protects what is stored in Jira; it does not sit between AI tools and Jira at read time.
- Files uploaded straight into an AI chat are not covered.
- Jira issue history keeps the original text; the current version is clean.
- Text inside images is not scanned.
- Visible-instruction rules are English-only and are flag-only by design.
- Agent-written content is trusted.
- The internal warning note lowers the risk that AI follows instructions; it is not a guarantee.
- AI that reads a ticket in the seconds before the scan finishes, outside a gated automation or the app's safe-read tools, can see the original.

## Privacy and security

See the [privacy policy](https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/marketplace/privacy.md) and [security overview](https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/marketplace/security.md). In short: the app runs on Atlassian, makes no external calls, and does not log ticket text.
