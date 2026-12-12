# Architecture

Injection Shield is a Forge app for Jira Service Management. It runs entirely on Atlassian's platform: no remotes, no outside network calls, no outside AI. It scans what customers write before any AI tool reads it, cleans hidden content in protected projects, and gives AI clients a safe way to read tickets.

## Components

```mermaid
flowchart LR
  subgraph Jira
    EV[Jira events<br/>created / updated / commented<br/>attachment / deleted]
    ISSUE[(Issues, comments,<br/>attachments)]
  end
  subgraph Forge app
    IN[intake<br/>handler] -->|jobs, key issue-&lt;id&gt;| SQ[[scan-queue]]
    IN --> AQ[[attachment-queue]]
    SQ --> SW[scan worker<br/>text · restore · confirm · trace]
    AQ --> AW[attachment worker]
    BQ[[backfill-queue]] --> BW[backfill worker]
    SW --> ENG{{engine<br/>pure TypeScript}}
    AW --> EX[extractors<br/>PDF · DOCX · HTML · text] --> ENG
    SW --> OUT[applyOutcome]
    AW --> OUT
    OUT --> KVS[(Forge storage<br/>state · originals · records · trace)]
    RET[retention<br/>daily] --> KVS
  end
  subgraph Surfaces
    PANEL[Issue panel<br/>Custom UI]
    ADMIN[Admin page<br/>Custom UI]
    LOZ[Status lozenge<br/>+ Shield status field]
    ROVO[Rovo actions<br/>Shield Analyst agent]
    MCP[MCP tools]
  end
  EV --> IN
  SW <-->|asApp| ISSUE
  OUT -->|property, labels,<br/>internal note| ISSUE
  PANEL & ADMIN & ROVO & MCP -->|resolvers / actions| KVS
  PANEL & ROVO & MCP -->|asUser reads| ISSUE
```

| Folder | Holds | Rule |
| --- | --- | --- |
| `src/engine/` | Detection, neutralization, X-ray, safe text, fingerprints | Pure: no `@forge/*`, no `node:*`, no clock, network or randomness. Same input → same output |
| `src/extractors/` | Attachment text and hidden spans (PDF, DOCX, HTML, text) | Size, page and zip-bomb caps |
| `src/pipeline/` | Jobs, trust, scanning, outcomes, panel, admin, AI tools, trace | All logic; handlers call into it |
| `src/jira/` | Thin REST wrappers, result classification | Bodies are never logged |
| `src/storage/` | KVS and entity repositories | Original stored before any rewrite |
| `src/handlers/` | Forge entry points | Thin |
| `static/` | Custom UI (React + Atlassian Design System, tokens only) | Untrusted text rendered as text nodes only |

## Event → queue → worker → outcome

1. **Intake** receives a Jira event, ignores the app's own writes and unprotected projects, and queues one job per changed source (summary, description, comment, custom field, attachment). Every job for an issue uses concurrency key `issue-<issueId>` with limit 1, so work on one issue never overlaps.
2. **Scan worker** loads the source, decides **author trust** (customer → untrusted; agent of the project or app → trusted; demo tickets → demo; copies found by the trace → always untrusted), skips unchanged content by hash, and runs the engine.
3. **Neutralize** (protected project, mode Clean, untrusted author, neutralizable findings): store the original in KVS first, re-read the source and compare its hash (optimistic concurrency), then write the cleaned content without notifications. If storing fails nothing is rewritten.
4. **applyOutcome** updates the issue state, writes the issue property `injection-shield`, labels (`shield-scanned`, `shield-flagged`), the Shield status field, one internal note, and a scan record. The property and labels are written after the content, so `shield-scanned` never sits on uncleaned text.
5. **Trace** (Phase 10): after a cleaned or flagged result with hidden or link findings, a trace job looks for copies in other issues (links, remote links, JQL phrase search), scans copies in protected projects as untrusted and labels copies elsewhere `shield-copy-found`.
6. **Failures**: 429/5xx are retried with backoff (5 attempts); permanent failures mark the source `error`, which keeps the AI gate closed.

Attachments go through the same path on their own queue; they are never modified, only flagged.

## Storage

| Key / entity | Content | Lifetime |
| --- | --- | --- |
| `state:<issueId>` | Per-source verdicts, hashes, finding digests, gate hash | Until the issue is deleted or the app uninstalled |
| `findings:<issueId>:<source>` | Full findings for the panel | Retention period |
| `orig:<issueId>:<source>:<seq>` (+ chunks) | Original content before cleaning, SHA-256 verified | Retention period |
| `trace:<issueId>` | Copies found: issue ids, keys, how and what matched | Retention period |
| entity `scan-record` | One row per scan: ids, verdict, rules, counts, timing — no text | Retention period |
| entity `audit-event` | Restores, confirms, settings changes, purges | Retention period |
| `settings`, `acct:<id>` | Admin settings; account type cache (no names) | While installed |

No display names, emails or ticket text are stored outside the originals and finding digests, and nothing leaves Atlassian.

## AI surfaces

- **Gate for automations**: the issue property, labels and Shield status field let Jira Automation and AI tools run only on `clean`, `cleaned` or `restored` tickets (`docs/automation-recipe.md`).
- **Rovo**: actions `check-ticket`, `safe-get-ticket`, `scan-text`, `get-stats`, `list-detections`, `explain-ticket`, the Safe ticket handling skill and the Shield Analyst agent. Inputs are validated, every read runs `asUser()` with the invoking user's permissions, and outputs never contain decoded hidden text.
- **MCP**: the same safe tools exposed to MCP clients through Forge's MCP module.

## Trust model

| Author | Trust | Effect |
| --- | --- | --- |
| Customer (portal, email, API) | untrusted | Scanned; cleaned in protected projects in Clean mode |
| Agent of the project, or an app | trusted | Skipped by default (optional setting scans it); ticket shows "Team-written" |
| Demo kit tickets (`shield-demo`) | demo | Scanned and cleaned like customer content |
| Copy found by the trace | untrusted | Scanned even when an agent pasted it |
