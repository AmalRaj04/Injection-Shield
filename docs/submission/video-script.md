# Video script (target 4:30–4:45, hard limit 5:00)

The video has three parts:

1. **Story intro (0:00–1:25):** an animation, [video/story.html](video/story.html). It shows the
   problem, why it matters and the fix.
2. **Product demo (1:25–4:30):** your screen recording on **one-atlas-invx**, project Customer
   Support (SUP).
3. **End card (4:30–4:36):** [video/end-card.html](video/end-card.html).

Read the narration at a calm pace, about 140 words a minute. Times are targets.

## Recording the animations

- Open the pages through a local server so the logo and screenshot load. From the repo root:

  ```bash
  python3 -m http.server 8765
  ```

  Then open `http://localhost:8765/docs/submission/video/story.html` in Chrome.
- Full screen: View → Enter Full Screen.
- Start QuickTime: File → New Screen Recording, choose the whole screen.
- Click or press Space to play. The cursor hides while it plays; R restarts.
- Stop recording after "Now, the real app." (about 1:25).
- Record `end-card.html` the same way for 6 seconds.
- To check a single moment, add `?t=30` to the URL: it opens paused at 30 s.

## Before recording the demo

- Fresh demo kit: delete `labels = shield-demo`, then admin page → **Demo kit** tab → Customer
  Support (SUP) → **Create demo tickets**, and wait 2 minutes.
- Write down the new keys. Below:
  - **A** is "Password reset link not working";
  - **B** is "Invoice PDF missing from portal";
  - **C** is "Question about data export";
  - **E** is "Engineering follow-up…".
- Browser: one window, 1920 × 1080, zoom 110%, bookmarks bar hidden, other tabs closed.
- Hide personal data: no email in view, no notifications. Use a test customer name.
- Claude Code terminal: large font, MCP server already added and signed in. Run one test call
  before recording.
- Mode **Clean**. In Settings → **More to scan**, leave agent scanning off.
- Sound: a quiet room and a headset mic. No music, or only music you made or own.

---

## 0. Story intro (0:00–1:25, animation)

On-screen captions carry the story, so narration is optional. If you narrate, read one line per
scene:

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00 | A customer fills in a help-center form | "A customer writes to support. Their password reset link has expired." |
| 0:08 | Maya's queue: the new ticket slides in, and she clicks Summarize | "Maya has thirty-eight tickets before lunch, so she asks AI for help." |
| 0:16 | The AI assistant summarizes the ticket and drafts a reply | "AI reads every ticket, summarizes it and drafts the reply. It's a huge time saver." |
| 0:24 | What Maya sees vs what AI reads: amber dots, then encoded characters | "But this ticket had one more line, written in invisible characters. Maya can't see it. The AI reads it as an instruction." |
| 0:38 | The reply carries a hidden image link; one click sends internal notes to an outside server | "The reply now carries a hidden image link. One click, and internal notes leave the company." |
| 0:50 | The same ticket reaches Rovo, Claude, Copilot, automation rules and custom bots | "This isn't one product's flaw. Every AI that reads untrusted tickets reads that line." |
| 0:58 | Logo, then the shield scans the ticket, lifts the hidden text out and stores the original | "Injection Shield removes hidden instructions before any AI reads them, and keeps the original safe." |
| 1:12 | A clean reply is sent, then the real X-ray panel | "Same ticket, same AI, safe answer. Here's the real app." |

## 1. How it protects (1:25–2:05)

**Screen:**
1. Ticket A: **Injection Shield** panel, X-ray view: What AI reads vs What people see.
2. The queue "Flagged by Injection Shield" with the **Shield status** column.
3. Ticket B panel: the image link, cleaned.
4. Ticket C: **Flagged**, with its label and internal note.

> This is the ticket from the story, inside Jira Service Management. On the left, what AI reads,
> with the hidden characters. Injection Shield removed them and stored the original first. Every
> request, comment and attachment in a protected space is scanned within seconds, and the queue
> shows the verdict. This one hid an image link that would leak internal notes: cleaned. This
> one gives orders to an AI in plain sight. People can read it, so Shield never changes it; it
> flags the ticket for a person.

## 2. Agents stay in control (2:05–2:25)

**Screen:**
- Ticket A → **Restore original**: show the confirm dialog, then click **Cancel**. Restoring
  would leave ticket A uncleaned for the later scenes.
- **Mark reviewed** on ticket C.
- The admin **Audit** tab.

> Agents stay in control. Restore original brings back the exact text, and Mark reviewed clears
> a flag. Both are recorded in the audit log.

## 3. Built for Rovo (2:25–2:55)

**Screen:**
- The panel's **Ask Shield Analyst** button, or Rovo chat → Shield Analyst.
- Ask "Is <A> safe to summarize?" and show the answer.

> The Shield Analyst agent calls the app's check-ticket action, so Rovo summarizes only the
> cleaned text and never repeats the hidden instruction. The same action ships as a Rovo skill
> any team can add to their own agents.

## 4. Built for MCP (2:55–3:25)

**Screen:**
- Claude Code terminal: "Use Injection Shield's safe get ticket on <A> and summarize it."
- Show the tool call and the clean summary.

> Developers read Jira through MCP too. Injection Shield exposes its own MCP tools. Here Claude
> reads ticket A through Shield and gets the cleaned text plus a safety verdict. Every call runs
> as the signed-in user.

## 5. Hidden content spreads (3:25–3:40)

**Screen:** ticket A panel → **Copies** → open ticket E and show it cleaned.

> Hidden text spreads when people copy tickets. Shield traced this engineering copy and cleaned
> it too.

## 6. Gate and admin (3:40–4:05)

**Screen:**
1. The automation rule with the `shield-scanned` condition.
2. Admin **Overview** charts.
3. **Detections**: filter, then **Export CSV**.
4. **Settings**: Flag-only mode and retention.

> Teams can run AI automations only on scanned, safe tickets. Admins get trends, a detections
> log with CSV export, a gentle Flag-only mode and data retention.

## 7. Proof and close (4:05–4:30)

**Screen:**
- The `corpus/REPORT.md` summary table on GitHub;
- then the README badges;
- then back to the X-ray panel.

> The detection engine is deterministic and measured: every hidden-content attack in the test
> corpus caught, and zero false positives on 203 real-world style tickets. It runs entirely on
> Atlassian Forge with no outside calls, and it's submitted to the Atlassian Marketplace.
> Customer text stays data. AI stays on task.

## End card (4:30–4:36)

Record [video/end-card.html](video/end-card.html) for 6 seconds.

---

## After recording

- Join the clips in order: intro, demo, end card. (iMovie: File → New Movie, drag the clips in,
  then File → Share → File, 1080p.)
- Check the length: under 5:00, ideally about 4:40.
- Watch once for personal data (emails, names, browser tabs) and for any spoken hidden payload.
- Upload to YouTube as **Public**:
  - title: "Injection Shield, Codegeist 2026";
  - description: the elevator pitch and the repo link.
- Paste the YouTube URL into Devpost.
