# Submission values — Injection Shield

Copy these into the developer console and the Marketplace forms. Links point at `main`.

## Submission record

| Item | Value |
| --- | --- |
| Submitted | 2026-12-11, pending Atlassian approval |
| Marketplace app (listing) id | 2686102330 (manage: https://marketplace.atlassian.com/manage/apps/2686102330) |
| Marketplace app key | `com.injectionshield.jira` (the key suggested for the form; check it under Details if a different one was entered) |
| Version under review | 2.0.0 (build 2000000); later deploys 2.1.0 and 2.2.0 are private until approval |
| Review ticket (Codegeist bonus-prize link) | ECOHELP-196447: https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447 |
| Partner verification ticket | ECOHELP-196448 |
| Privacy & Security tab | Completed 2026-12-11 (answers below) |
| Security questionnaire | Partner, Partner - Extended, Forge, Vulnerabilities and Contacts tabs completed and submitted for review 2026-12-11 |
| App B (Marketplace copy) | Forge app `ari:cloud:ecosystem::app/3fe3f52d-e80c-4c36-8434-547c446beb8a`, deploy with `npm run deploy:marketplace` |
| App A (judges, "Injection Shield (Codegeist)") | Forge app `ari:cloud:ecosystem::app/6fd514a5-47f1-4e98-b281-4a39fe02d31d`; sharing on, installation link kept by you (not committed: it contains a signature); never submit to Marketplace |
| Vendor | Amal Raj |

## Developer console → Distribution → Edit

| Field | Value |
| --- | --- |
| Install this app onto | Jira |
| Vendor name | Injection Shield |
| Customer support contact | injectionshield.support@gmail.com |
| Privacy policy | https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/marketplace/privacy.md |
| Terms of Service | https://www.atlassian.com/licensing/marketplace/end-user-agreement-v1 (Atlassian's standard end-user agreement) |
| Stores personal data? | No: the app stores Atlassian account IDs only (content authors, who marked reviewed or restored, audit log, 24-hour trust cache). Atlassian's form says to answer No when only account IDs are stored. No names or emails. |

## Marketplace listing

| Field | Value |
| --- | --- |
| Pricing | Free |
| Documentation URL | https://github.com/AmalRaj04/Injection-Shield/blob/main/docs/marketplace/support.md |
| Support | injectionshield.support@gmail.com, reply within 2 business days |
| Work item tracker | https://github.com/AmalRaj04/Injection-Shield/issues |
| Privacy policy | as above |
| End user terms | as above |
| Name, tagline, description, highlights | `listing.md` |
| Screenshots and captions | `screenshots/` and `screenshots.md` |
| Security answers | `security.md` |

Images (all in `assets/`):

| Listing field | File |
| --- | --- |
| Hero banner (960 × 600) | `banner-960x600.png` |
| App logo (144 × 144) | `logo-144.png` (`logo-512.png` if a larger one is asked for) |
| Highlight 1 "See what AI reads" | `1-xray-panel-1840x900.png`, cropped: `highlight-1-xray-580x330.png` |
| Highlight 2 "Clean at the source, keep the record" | `3-detections-1840x900.png`, cropped: `highlight-2-detections-580x330.png` |
| Highlight 3 "Built for Rovo and MCP" | `4-shield-analyst-1840x900.png`, cropped: `highlight-3-analyst-580x330.png` |
| Additional screenshots | `2-admin-overview-1840x900.png`, `5-get-started-1840x900.png`, `6-attachment-flagged-1840x900.png` |

Captions for every image are in `screenshots.md`.

## Highlights (Page design)

### Highlight 1

- Image: `assets/1-xray-panel-1840x900.png`
- Title (17/50): See what AI reads
- Description (202/220): The issue panel says what was hidden and what it tries to do. Its X-ray shows what an AI tool reads above what people see, with hidden text as labelled blocks, so an agent can judge a ticket in seconds.
- Caption (120): The X-ray view shows what AI reads and what people see. Hidden instructions are removed; the original is kept for review

### Highlight 2

- Image: `assets/3-detections-1840x900.png`
- Title (36/50): Clean at the source, keep the record
- Description (201/220): In Clean mode, hidden content is removed from the ticket and outside images become plain text. Visible text is never rewritten. The original is stored first, and an agent can restore it from the panel.
- Caption (92): Every scan is logged with verdict, severity and technique. Filter by project, result or date

### Highlight 3

- Image: `assets/4-shield-analyst-1840x900.png`
- Title (22/50): Built for Rovo and MCP
- Description (200/220): The Check ticket safety action, the Safe ticket handling skill and three MCP tools give AI tools scanned, cleaned ticket text. The Shield Analyst agent answers questions about detections in Rovo chat.
- Caption (109): Ask Shield Analyst in Rovo what was blocked, which projects are targeted, and whether a ticket is safe for AI

## Privacy and security tab (partner account → app → Privacy and Security)

| Question | Answer |
| --- | --- |
| Stores End-User Data outside Atlassian? | No. All data is in Forge hosted storage on Atlassian. |
| Logs End-User Data? | No. Logs hold ids, counts and rule ids only. |
| Privacy policy link | as above |
| Security contact | injectionshield.support@gmail.com |
| Scope justifications | `security.md` |
