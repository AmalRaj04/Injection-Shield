# Gate AI automations on Injection Shield

Injection Shield scans customer-written text within seconds to a minute of a change. AI steps in
Jira Automation should wait for that scan. Customer text stays data. AI stays on task.

## Rule 1: run AI only on scanned, safe tickets

1. **Trigger:** Field value changed → field `Labels`. (For "Work item created" rules, use this
   trigger instead: the app adds `shield-scanned` once the scan is done.)
2. **Condition (JQL):**

   ```
   labels = shield-scanned AND shieldVerdict in (clean, cleaned, restored)
   ```

3. **Action:** your AI step (Rovo agent, summarize, triage).

`cleaned` is safe for AI: the hidden content was removed and the original is stored for review.

## Rule 2: route flagged tickets to a person

Same trigger, condition `labels = shield-flagged`, action: assign to a team or add a comment for
an agent. Flagged text was not changed; a person should read it before AI does.

## Comment-driven AI rules

Trigger "Work item commented", then the condition
`shieldScannedAt >= -10m AND shieldVerdict != flagged`.

## Queue: "Flagged by Injection Shield"

Project settings → Queues → Create queue, with the JQL

```
"Shield status" in (Flagged, Cleaned)
```

Add the **Shield status** column to any queue to see the verdict at a glance. The column is
offered only once the field is on the space's view screens (Settings → Work items → Fields →
Shield status → Screens). Right after install the field name can take a few minutes to work in
JQL; the fallback `shieldVerdict in (flagged, cleaned)` works at once.

Verified on the dev site: the `shieldVerdict` alias works in Automation JQL (V-10) and the Shield
status field works in JQL and as a queue column (V-15, V-16).
