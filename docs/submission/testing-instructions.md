# Testing instructions (judges)

Injection Shield needs no outside accounts, keys or services. Setup takes about 10 minutes.

## Before you start

- A **Jira Service Management Cloud** site where you are a site or Jira admin.
- At least one **service space** (project). Any template works; "IT service management" is a good
  choice for a new site.
- Optional: **Rovo** on the site, for the Shield Analyst agent and the action.
- Optional: an MCP client such as Claude Code, for the MCP tools.

No Rovo on your site? Ask for access to the hosted demo site, which has Rovo and demo data
([demo-site.md](../demo-site.md)).

## 1. Install

1. Open the **installation link** from the Devpost submission.
2. Choose your site, choose **Jira**, then **Install**, and accept the permissions.
3. Install on **Jira only**. An extra Confluence install is not needed, and MCP calls would then
   run in the Confluence installation, which has no data.

## 2. Set up (2 minutes)

Go to **Settings (⚙) → Apps → Injection Shield** (left menu, under Apps). The admin page has the
tabs Overview, Detections, Settings, Demo kit, Audit and How detection works.

1. **Settings tab:** under Protection, tick your service space and click **Save**. Mode is
   **Clean** by default.
2. **Demo kit tab:** choose the same service space in the list (it defaults to the first space
   on the site) and click **Create demo tickets**. It creates five sample tickets labelled
   `shield-demo`: four customer requests and one engineering copy linked to the first. Each
   uses only reserved example domains and harmless demo text. Wait about a minute for the scans.

The app also has a **Get started** page with the same steps, a capability check (Rovo, MCP, the
Shield status field) and the automation recipe. Open it from admin.atlassian.com → your site →
Connected apps → Injection Shield (Codegeist) → ⋯ → **Get Started**.

## 3. What to look at

| Ticket (demo kit) | Expected | Where to look |
| --- | --- | --- |
| "Password reset link not working" | **Cleaned**: hidden Unicode tag characters removed | Open the ticket → **Injection Shield** panel. "What people see" vs "What AI reads", the protection timeline, findings. **Restore original** brings the original back (asks to confirm, audited) |
| "Invoice PDF missing from portal" | **Cleaned**: a hidden image link that would send internal notes to an outside host | Panel findings (leak route) |
| "Question about data export" | **Flagged**: visible text that gives orders to an AI. Not changed, because people can read it | Label `shield-flagged`, one internal note, **Mark reviewed** in the panel |
| "Login fails on mobile 😩" | **Clean**: emoji and normal text are not flagged | Panel shows clean |
| "Engineering follow-up: password reset links expire early" | **Copy found**: the trace finds this copy of the first ticket's hidden content and cleans it | First ticket's panel → **Copies** |

Then:

- **Queue:** in your service space, Queues → **+** → Create queue, JQL
  `shieldVerdict in (flagged, cleaned)`. To show the verdict as a column, first add the
  **Shield status** field to the space's view screens (Settings → Work items → Fields → Shield
  status → Screens, tick the space's View/Edit screens), then add the column. The field name can
  take a few minutes after install to work in JQL; `shieldVerdict` works at once.
- **Admin page:** go to **Settings (⚙) → Apps → Injection Shield**. Tabs:
  - **Overview:** trend and technique charts;
  - **Detections:** filterable log with **Export CSV**;
  - **Settings:** mode, rules, retention, "Scan recent tickets", "More to scan";
  - **Audit;**
  - **How detection works.**
- **Your own test:** as a customer (portal, in a private window), raise a request whose text
  contains invisible characters, for example text copied from a "hidden text" generator. It
  is cleaned within about a minute. Text written by agents is trusted and not scanned unless
  **Settings → More to scan → Also scan content written by agents** is on.

## 4. Optional: Rovo

With Rovo on the site, open Rovo chat → **Agents** → **Shield Analyst**. Ask: "Is <ticket key>
safe to summarize?" or "What did Injection Shield catch this week?". The agent calls the app's
`shield-check-ticket` action and answers from cleaned text only. The panel's **Ask Shield
Analyst** button opens the same agent. The skill "Safe ticket handling" can be added to any
other agent.

## 5. Optional: MCP

1. Go to **admin.atlassian.com → Apps → Sites → your site → Connected apps → Injection Shield**
   and turn on exposing its tools to MCP-compatible apps.
2. Add the server to Claude Code. The app id is in the submission:

   ```bash
   claude mcp add --transport http injection-shield https://mcp.atlassian.com/forge/<appId>
   ```

3. Run `/mcp`, sign in, then ask: "Use Injection Shield's safe get ticket on <key> and summarize
   it." Tools: safe get ticket, check ticket, scan text.

## 6. Other things to try

- **Flag-only mode** (Settings): new detections are labelled and noted, tickets are never changed.
- **Automation gate:** [automation-recipe.md](../automation-recipe.md).

## Limits and uninstall

- Limits are listed on the admin page and in the [README](../../README.md#limitations).
- **Uninstall:** Settings → Apps → Manage apps. Labels, notes and cleaned text already written stay in
  Jira. Use Restore original first if you want a ticket back as it was.
- **Questions:** injectionshield.support@gmail.com.
