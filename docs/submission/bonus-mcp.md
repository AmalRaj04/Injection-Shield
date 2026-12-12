# Bonus: Best MCP integration

MCP lets Claude, Cursor, Copilot and other clients read Jira directly. Every one of them can be
steered by text hidden in a customer ticket: prompt injection affects the whole industry.
Injection Shield exposes a `rovo:mcp` server so MCP clients get scanned content by default.

## Tools

| Tool | What it returns |
| --- | --- |
| `shield-safe-get-ticket` | The ticket with summary, description and comments as scanned text, plus a safety verdict. Hidden content is removed or shown as escaped `⟦U+XXXX⟧` tokens |
| `shield-check-ticket` | `safeToActOn`, verdict and finding types for one ticket |
| `shield-scan-text` | On-demand scan of any text up to 100,000 characters, for content an agent is about to use (email bodies, documents, web snippets) |

## Designed for model-driven input

- **Inputs come from a model and may be wrong:**
  - keys are validated before any Jira call;
  - text length is capped;
  - unknown or inaccessible tickets return `not-found-or-no-access`.
- **Calls run as the signed-in user** (`asUser()`), so a client never sees more than that person
  can see in Jira.
- **No raw payload in any output.** A property test over every attack fixture in the corpus
  checks that no hidden text or decoded instruction is returned.
- **Fails closed:** if a ticket shows Shield's removal marker or note but its scan data is not
  available, the safe read says it is not safe to act on.
- **Fast:** a 100,000-character scan takes about 60 ms in the engine.

## Setup

1. A site admin turns on *Connected apps → Injection Shield → expose tools to MCP-compatible
   apps*.
2. `claude mcp add --transport http injection-shield https://mcp.atlassian.com/forge/<appId>`
3. `/mcp` to sign in, then: "Use Injection Shield's safe get ticket on DEMO-1 and summarize it."

Verified from Claude Code: the client listed the three tools, and safe reads returned cleaned
text with `safeToActOn: false` on a ticket with hidden instructions ([verification.md](../verification.md),
AC-U6).

## Why it matters

Standard tools return whatever is stored. Injection Shield's tools add a safety layer where AI
reads: customer text stays data, and AI stays on task.
