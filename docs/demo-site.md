# Hosted demo site (for judges)

A Jira Service Management site with Injection Shield installed from the production environment,
Rovo switched on, demo data in project **Customer Support (SUP)**, and the app's tools exposed to MCP clients.

Customer text stays data. AI stays on task.

## Get access

Send the email address of your Atlassian account to **injectionshield.support@gmail.com**
(subject "Codegeist demo access"). You get agent access to project SUP and admin access to the
app's pages, usually within a day. The demo video shows the same steps if you prefer not to sign in.

## 10-minute tour

| # | Where | What to look at |
| --- | --- | --- |
| 1 | SUP queue → "Flagged by Injection Shield" | The **Shield status** column: cleaned, flagged and clean tickets side by side |
| 2 | Ticket "Password reset link not working" → **Injection Shield** panel | X-ray: "What people see" next to "What AI reads". The hidden instruction was written in invisible Unicode tag characters; it was removed and the original is kept for review |
| 3 | Same panel → **Restore original** / **Mark reviewed** | Agents stay in control; both actions are audited |
| 4 | Ticket "Invoice PDF missing from portal" | A hidden image link that would send internal notes to an outside host, cleaned |
| 5 | Ticket "Question about data export" | Visible text that gives orders to an AI: flagged for a person, not changed |
| 6 | Ticket "Engineering follow-up: password reset links expire early" | Contamination trace: the original ticket's panel lists this copy under **Copies** |
| 7 | Apps → Injection Shield → **Overview** and **Detections** | Trends, detection log, Export CSV |
| 8 | Rovo chat → **Shield Analyst** | Ask "Is SUP-1 safe to summarize?" or "What did Injection Shield catch this week?". The agent calls the app's `shield-check-ticket` action and answers from cleaned text only |
| 9 | Your own MCP client (optional) | See below |

## MCP from your own client (optional)

1. A site admin has turned on **Connected apps → Injection Shield → expose tools to
   MCP-compatible apps** on this site.
2. Add the server to your client, for example Claude Code:

   ```bash
   claude mcp add --transport http injection-shield https://mcp.atlassian.com/forge/<appId>
   ```

   The app id is sent with your access email.
3. Run `/mcp`, sign in with your Atlassian account, and ask: "Use Injection Shield's safe get
   ticket on SUP-1 and summarize it." The tool returns the scanned text and a safety verdict,
   never the hidden payload.

The app is installed on **Jira only** on this site. With an extra Confluence install, MCP calls
run in the Confluence installation, which has no settings or scan data.

## Reset (site owner)

No script or API token is needed:

1. In SUP, search `labels = shield-demo` and bulk-delete the results. Injection Shield removes
   everything it stored for those tickets.
2. Settings → Apps → **Injection Shield** → **Demo kit** tab → choose Customer Support (SUP) →
   **Create demo tickets**. It creates the five demo
   tickets again (four customer requests and the engineering copy), links the copy, and queues
   the scans.
3. After about a minute, open the queue and check the Shield status column.
