# Demo video

**Watch:** https://www.youtube.com/watch?v=k4-fgVqKSZM (4:55, public, English captions)

The video has two parts:
- a story intro (0:00–1:21): a motion-design film made with Remotion that explains the problem and the fix;
- the product demo (1:21–4:55): screen recordings on the demo site, project Customer Support (SUP).

The voiceover was recorded separately and edited in VN. The captions file is
[video-subtitles.srt](video-subtitles.srt).

## Chapters and voiceover

### 0:00 The problem: your help desk has a new reader

Think about who actually reads your support tickets these days. It's not just people anymore.
Say a person contacts support because their password reset isn't working. Agents are busy, so
they let AI do the heavy lifting: catch up on the ticket, sum it up and write fast replies.

So on screen, nothing's off. But tucked inside are characters no human can see. People skip
right past them. The model doesn't, and to a model, that's just more text to follow.

So it does what it's told. AI can look up tickets, pull data and send messages, and that hidden
sentence uses all of it: grab API keys, reset tokens, customer emails, and send them off. Every
person did their job right.

And swapping tools won't fix it. Chat assistants, agents, MCP clients: if it reads the ticket,
it reads the hidden line too. So I built a fix. That's Injection Shield.

Every ticket gets checked the second it lands. Invisible text is stripped out, the original is
saved, and AI gets only what the customer really wrote. Customers get help, and AI sticks to its
job. Let's see it in Jira.

### 1:21 How Injection Shield protects tickets

Here's the ticket inside Jira Service Management. To the agent, it's just another password reset
request. But Injection Shield checked it within seconds of it arriving. It found the invisible
characters, saved the original, then removed them. The X-ray puts both views side by side: what
your team sees, and what AI would have read.

Real customers never need invisible characters to ask for help, so removing them costs nothing.
The actual question stays exactly as it is.

This one hides an image link. If an AI copied it into a reply, opening that email would quietly
send data to an outside server. Shield took it out.

This one gives orders to AI in plain sight. Shield never rewrites what people can read, so it
flags the ticket and lets your agents decide.

### 2:10 Agents stay in control

Cleaning is safe, but your team always has the final word. Flip between the ticket as it arrived
and as it is now. Nothing is lost. The original is kept as evidence. If anything was removed by
mistake, one click restores the exact original. Shield only disarms the ticket. It never decides
for you.

Same with the flagged ticket. An agent reads it and makes the call. Once they've checked it, mark
it reviewed. The queue updates, and every decision is on record.

### 2:44 Built for Rovo: Shield Analyst

Your agents already work with AI inside Jira. So Injection Shield comes with its own Rovo agent,
Shield Analyst. Agents can ask it about any ticket before trusting it. Is this one safe to work
with? It calls Shield's own check, so it answers from the cleaned text: what was hidden, what was
removed and what to do next. It never repeats the hidden instruction. And the same check is
available to any team's own Rovo agents.

### 3:12 Built for MCP: safe ticket reads for any AI client

AI doesn't only read tickets inside Jira. Developers and their coding agents pull ticket context
through MCP. Injection Shield exposes its own MCP tools through Atlassian's MCP server. Any MCP
client can call them, and every call runs as the signed-in user with their Jira permissions.
Instead of raw ticket text, the client gets the cleaned version plus a safety verdict, so the
agent can still do its job without ever seeing the hidden payload.

### 3:39 Admin: overview, detections, settings

For admins, there's the big picture: how many tickets were scanned, what was caught and which
tricks attackers are trying. Every detection is logged, and you can export it for your security
team or an auditor.

You choose which projects are protected and how. Clean removes hidden content automatically. Flag
only marks tickets and leaves everything to a person. You can tune what gets scanned, from
comments to attachments, to fit how your team works. A built-in demo kit lets you try it safely.
Every restore and review is in the audit log.

And detection isn't another AI guessing. It's clear, tested rules that run entirely on Atlassian,
so ticket data never leaves your site.

### 4:24 Tested and trusted

To know this works, I didn't just try a few examples. I built a test set from every hidden-text
trick known today, plus hundreds of everyday support tickets, and checked every result
([corpus/REPORT.md](../../corpus/REPORT.md)). It catches all the attacks and leaves normal
tickets as they are. The hard part is the in-between: emoji, Arabic, Hindi, code snippets, real
text that just looks suspicious.

Teams want AI to speed up support, but tickets come from anyone. Injection Shield makes that
safe, so you can use AI with confidence. Customer text stays data. AI stays on task.
