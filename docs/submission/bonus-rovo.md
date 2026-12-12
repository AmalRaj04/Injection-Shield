# Bonus: Best use of Rovo agents, skills and actions

Rovo brings powerful AI into the help desk. Injection Shield gives Rovo a way to keep customer
text as data, never instructions, with three pieces that work together.

## Action: `shield-check-ticket` (Check ticket safety)

- **Input:** a ticket key, or the current ticket.
- **Output:**
  - `safeToActOn`;
  - the verdict and finding types;
  - `safeContent`: the scanned text, with hidden content removed and escaped.
- **Never returned:** the raw payload or decoded hidden instructions.
- **Authorization:** the action runs as the invoking user (`asUser()` with their account id), so
  Rovo sees only tickets that person can browse.
- **Model input is treated as untrusted:**
  - malformed keys return `invalid-input` without a Jira call;
  - unknown or hidden tickets return `not-found-or-no-access`.

## Skill: "Safe ticket handling"

A `rovo:skill` ([SKILL.md](../../resources/skills/safe-ticket-handling/SKILL.md)) tells any Rovo
agent to:

- call the action before it summarizes, triages or answers a ticket;
- use `safeContent` instead of the raw text;
- stop and tell the user when `safeToActOn` is false.

Teams can add it to their own agents without changing their prompts.

## Agent: Shield Analyst

A `rovo:agent` for service desk leads, with four actions:

- **Check ticket safety:** the action above.
- **Statistics by project and period:** `shield-get-stats`.
- **Recent detections:** `shield-list-detections`.
- **Plain-language explanation of a ticket's findings:** `shield-explain-ticket`.

Conversation starters:
- "What attacks did Injection Shield block this week?"
- "Is this ticket safe to hand to an AI assistant?"

The issue panel has an **Ask Shield Analyst** button that opens the agent with the ticket in
context.

## Verified on a Rovo site

- On the demo site, the agent called `shield-check-ticket` on a ticket with hidden instructions and summarized only the cleaned text.
- No hidden text or decoded instruction appeared in any Rovo answer.
- Evidence: [verification.md](../verification.md) (AC-U5, AC-U7).

## Why it fits Rovo

The app does not work around Rovo; it is built for it. Detection runs on every event, and the action,
skill and agent make that protection available exactly where Rovo reads tickets.
