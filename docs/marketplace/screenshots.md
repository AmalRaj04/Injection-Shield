# Marketplace screenshots — Injection Shield

Six screenshots, in upload order. Captions are the text for the listing.

Final files: `docs/marketplace/screenshots/1-…6-*.png`, 2940 × 1666 each.

## Rules for every shot

- Size: 1840 × 900 px or larger (same size for all six). Use a browser window at least 1840 px wide; crop, do not scale up.
- Light theme (Jira → Profile → Theme → Light).
- Production install of the app on the demo site, after the final ruleset is frozen.
- Demo data only: tickets from the demo kit (`shield-demo`) or corpus files. No real names, emails or customer data. Use a demo customer account with a neutral name.
- Hide browser bookmarks, extensions and notifications. No personal avatar or site name you do not want public.
- Do not show a full attack payload in readable form outside the X-ray view (UPGRADE U-1).
- Before each shot, wait until skeletons are gone and the panel shows final data.

## Demo site links (production install on one-atlas-invx)

- Admin page (shots 2, 3): `https://one-atlas-invx.atlassian.net/jira/settings/apps/6fd514a5-47f1-4e98-b281-4a39fe02d31d/313cbae5-da22-4d87-8649-c695e0ac4b01`
- Get started (shot 5): `https://one-atlas-invx.atlassian.net/jira/settings/apps/get-started/6fd514a5-47f1-4e98-b281-4a39fe02d31d/313cbae5-da22-4d87-8649-c695e0ac4b01`
- Shot 1 ticket: DEMO-9 ("Password reset link not working"). Shot 4: open "Ask Shield Analyst" from DEMO-9's panel, then ask the starter question.

## 1. X-ray issue panel on a cleaned ticket

- **Page:** demo ticket A ("Password reset link not working"), agent view in the JSM queue, Injection Shield panel expanded in the right-hand column.
- **State:** Clean mode; ticket A scanned and cleaned. Click **Show hidden text**, then open **Details** (source "Description", version switch on **As received**).
- **Must be visible:** status card with headline "Hidden instruction removed from the description", the Cleaned lozenge and "Removed … · safe for AI now"; the "What was found" line with technique and intent; the actions (Mark reviewed, Ask Shield Analyst); in Details, "What AI reads" with the hidden-character chip and decoded block above "What people see", and the one-line timeline; the ticket description on the left showing the normal-looking request.
- **Caption:** "The X-ray view shows what AI reads and what people see. Hidden instructions are removed; the original is kept for review."

## 2. Admin Overview

- **Page:** ⚙ Settings → Apps → Injection Shield → **Overview** tab.
- **State:** 30-day range, after the demo kit has run and the corpus attachments are scanned, so every chart has data.
- **Must be visible:** stat row (Scanned, Cleaned, Flagged, Restored with change from the previous period); threat trend chart; technique breakdown; targeted projects; recent detections feed; mode badge; Protection status card.
- **Caption:** "See what was cleaned and flagged, which techniques were used, and which projects are targeted."

## 3. Detections

- **Page:** ⚙ Settings → Apps → Injection Shield → **Detections** tab.
- **State:** no filters; rows covering cleaned, flagged and clean results, including the DEMO-14 attachment row.
- **Must be visible:** filter bar (project, result, dates); table columns with time, ticket, source, result, severity, rules and trigger.
- **Caption:** "Every scan is logged with verdict, severity and technique. Filter by project, result or date."

## 4. Shield Analyst in Rovo chat

- **Page:** Rovo chat with the Shield Analyst agent, on a site where Rovo is enabled.
- **State:** a fresh chat; ask the starter "What attacks did Injection Shield block this week?" and wait for the full answer.
- **Must be visible:** the question; an answer with counts and top techniques taken from the actions; follow-up suggestions. The answer must describe hidden instructions in words and quote no payload.
- **Caption:** "Ask Shield Analyst in Rovo what was blocked, which projects are targeted, and whether a ticket is safe for AI."

## 5. Get started

- **Page:** ⚙ Settings → Apps → Manage apps → Injection Shield → **Get started**.
- **State:** steps 1 and 2 done, step 3 open (so the page shows progress and the gate condition).
- **Must be visible:** "2 of 3 steps done"; the three steps (Protect projects, Run the demo kit, Gate AI automations); the JQL condition with its copy button; the capability check list.
- **Caption:** "Get started in three steps: protect projects, run the demo kit, and make AI automations wait for the scan."

## 6. Attachment X-ray (flagged PDF)

- **Page:** a ticket created by a demo customer account, with `corpus/files/hidden-white-text.pdf` attached; Injection Shield panel expanded; the attachment source selected.
- **State:** attachment scanned and flagged; not yet marked reviewed.
- **Must be visible:** status card headline "Attachment contains hidden text (file not changed)" with the Flagged lozenge; the **Mark reviewed** button; Details opened on the attachment, showing "File not changed" and the hidden white text in "What AI reads"; the attachment in the ticket, unchanged. Leave "Show hidden text" closed in this shot.
- **Caption:** "Hidden text in PDF, Word and HTML attachments is flagged. Files are never changed."
