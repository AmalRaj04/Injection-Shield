# Bonus: Best Marketplace published app

Injection Shield is submitted to the Atlassian Marketplace as a free app for Jira Service
Management Cloud. The review ticket is
[ECOHELP-196447](https://ecosystem.atlassian.net/servicedesk/customer/portal/34/ECOHELP-196447).

## Ready for customers, not only for a demo

- **Runs on Atlassian:** the app makes no external calls, has no remote back end and calls no
  outside AI. All data lives in Forge storage on the customer's site.
- **Least privilege:** five scopes (`read:jira-work`, `write:jira-work`, `read:jira-user`,
  `read:servicedesk-request`, `storage:app`). No outside hosts are allowed. Resolvers check permissions on every call:
  admin pages need Jira admin rights, and Restore original needs edit permission on the ticket.
- **Privacy by design:**
  - no ticket text in logs;
  - account ids only, never names or emails;
  - a retention setting (7–365 days);
  - cleanup when a ticket is deleted.
  
  Policy: [privacy.md](../marketplace/privacy.md).
- **Security work done before review:**
  - security questionnaire, Privacy & Security tab and a vulnerability contact;
  - CodeQL on every push;
  - every regex bounded and tested against 100 KB adversarial input;
  - a written [threat model](../threat-model.md) and [security checklist](../security-checklist.md).
- **Quality signals:** 718 unit tests, 94% line coverage, deterministic detection engine,
  measured detection and false-positive rates in [`corpus/REPORT.md`](../../corpus/REPORT.md).

## Built to be adopted

- A **Get started** page walks an admin through protecting a project, running a demo kit that
  creates safe sample tickets, and gating AI automations on the Shield verdict.
- **Flag-only mode** lets a cautious team try the app without changing any ticket.
- **Scan recent tickets** covers tickets that arrived before the app was installed.
- Listing copy, screenshots and support pages are in [docs/marketplace](../marketplace/).

## Why it matters for the ecosystem

Every team switching on Rovo or connecting an MCP client to Jira faces the same question: is
customer-written text safe for AI to read? Injection Shield answers it inside Jira, with no new
infrastructure, so admins can ship AI-assisted support with confidence.
