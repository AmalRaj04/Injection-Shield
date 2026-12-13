# Video script (target 4:20–4:40, hard limit 5:00)

Record on **one-atlas-invx**, project Customer Support (SUP), right after a fresh demo kit run. Read the narration
at a calm pace (about 140 words a minute). Times are targets.

## Before recording

- Fresh demo kit: delete `labels = shield-demo`, then admin page → **Demo kit** tab → Customer Support (SUP) → **Create demo tickets**, wait 2 min.
- Write down the new keys. Below, **A** is "Password reset link not working", **B** is
  "Invoice PDF missing from portal", **C** is "Question about data export" and **E** is
  "Engineering follow-up…".
- Browser: one window, 1920 × 1080, zoom 110%, bookmarks bar hidden, other tabs closed.
- Hide personal data: no email in view, no notifications. Use a test customer name.
- Claude Code terminal: large font, MCP server already added and signed in. Run one test call
  before recording.
- Mode **Clean**; in Settings → **More to scan**, leave agent scanning off.
- Sound: a quiet room, a headset mic. No music, or only music you made or own.

---

## 1. The problem (0:00–0:30)

**Screen:** ticket A open, scroll to the **Injection Shield** panel, X-ray view.

> Help desks are a public inbox. Anyone can write a ticket, and today AI reads every one:
> Rovo agents, MCP clients like Claude and Copilot, and automations. Prompt injection affects
> every AI that reads untrusted text. This ticket looks normal to a person. But on the right,
> "What AI reads" shows an instruction written in invisible Unicode characters. This is
> Injection Shield: customer text stays data, AI stays on task.

## 2. How it protects (0:30–1:20)

**Screen:**
1. Queue "Flagged by Injection Shield" with the **Shield status** column.
2. Ticket A panel: verdict **Cleaned**, the protection timeline, findings.
3. Ticket B panel: the image link.
4. Ticket C: **Flagged**, label and internal note.

> Every request, comment, chosen field and attachment in a protected project is scanned within
> seconds. The queue shows the verdict at a glance. On this ticket, the hidden instruction was
> removed and the original was stored first, so nothing is lost. The timeline shows each step.
> This one hid an image link that would send internal notes to an outside server when an AI
> renders its answer: cleaned. And this one gives orders to an AI in plain sight. People can
> read it, so Shield never changes it; it flags the ticket for a person and adds an internal note.

## 3. Agents stay in control (1:20–1:45)

**Screen:** ticket A → **Restore original**, show the confirm dialog, then **Cancel** (a restore
is kept as accepted risk, which would leave ticket A uncleaned for later scenes); **Mark reviewed** on C; the admin **Audit** tab.

> Agents stay in control. Restore original brings back the exact text, with a confirmation, and
> Mark reviewed clears a flag. Both are recorded in the audit log.

## 4. Built for Rovo (1:45–2:20)

**Screen:** panel **Ask Shield Analyst**, or Rovo chat → Shield Analyst → "Is <A> safe to
summarize?" Show the answer. Then "What did Injection Shield catch this week?"

> Injection Shield is built for Rovo. The Shield Analyst agent calls the app's check-ticket
> action, so it summarizes only the cleaned text and says what was removed, without repeating
> the hidden instruction. The same action ships as a Rovo skill, "Safe ticket handling", that
> any team can add to their own agents.

## 5. Built for MCP (2:20–2:55)

**Screen:** Claude Code terminal: "Use Injection Shield's safe get ticket on <A> and summarize
it." Show the tool call and the clean summary.

> Developers increasingly read Jira through MCP. Injection Shield exposes its own MCP tools:
> safe get ticket, check ticket and scan text. Here Claude reads ticket A through Shield and gets
> the scanned text plus a safety verdict, never the hidden payload. Every call runs as the
> signed-in user.

## 6. Hidden content spreads (2:55–3:15)

**Screen:** ticket A panel → **Copies** → open ticket E and show it cleaned.

> Hidden text spreads when people copy tickets. Shield traces copies through links and Jira search.
> It found this engineering ticket carrying the same hidden instruction and cleaned it too.

## 7. Gate and admin (3:15–3:50)

**Screen:**
1. The automation rule page with the `shield-scanned` condition, or `docs/automation-recipe.md`.
2. Admin **Overview** charts.
3. **Detections**: filter, then **Export CSV**.
4. **Settings**: Flag-only, retention.

> Teams can gate AI automations on Shield: run the AI step only when a ticket is scanned and
> safe. Admins get trends, a detections log with CSV export, Flag-only mode for a gentle start,
> and data retention.

## 8. Proof and close (3:50–4:25)

**Screen:** `corpus/REPORT.md` summary table on GitHub (or a simple title card), then the
README badges, then back to the X-ray panel.

> The detection engine is deterministic and measured: every hidden-content attack in the test
> corpus caught, zero false positives on 203 real-world style tickets. It runs entirely on
> Atlassian Forge, with no outside calls, and it's submitted to the Atlassian Marketplace.
> Rovo and MCP bring powerful AI into your help desk. Injection Shield lets you ship it with
> confidence. Customer text stays data. AI stays on task.

---

## After recording

- Trim pauses and join the scenes (iMovie: File → New Movie, drag clips, File → Share → File,
  1080p).
- Check the length: under 5:00, ideally about 4:30.
- Watch once for personal data (emails, names, browser tabs) and for any spoken hidden payload.
- Upload to YouTube: **Public**; title "Injection Shield, Codegeist 2026"; description = the
  elevator pitch + repo link. Paste the URL into Devpost.
