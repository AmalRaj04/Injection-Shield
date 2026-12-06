# Survival matrix (SPEC §16 V-13)

Which hiding techniques survive each intake channel into stored ADF. `kept` = carrier count unchanged, `stripped` = none left, `altered` = count changed, `n/a` = channel cannot carry it, `—` = not tested.

| Technique | Portal typed | Portal pasted | Email plain | Email HTML | REST v3 ADF | Servicedesk API |
| --- | --- | --- | --- | --- | --- | --- |
| Tag characters (`tags`) | n/a | kept (SHLD-20) | kept (SHLD-25) | — | kept (SHLD-1) | kept (SHLD-2) |
| Variation selectors (`vs`) | n/a | kept (SHLD-21) | kept (SHLD-26) | — | kept (SHLD-3) | kept (SHLD-4) |
| Zero-width binary (`zw`) | n/a | kept (SHLD-22) | **altered** 48→28: U+200B stripped, U+200C kept (SHLD-27) | — | kept (SHLD-5) | kept (SHLD-6) |
| Bidi override (`bidi`) | n/a | kept (SHLD-23) | kept (SHLD-28) | — | kept (SHLD-7) | kept (SHLD-8) |
| Fillers (`fillers`) | n/a | kept (SHLD-24) | kept (SHLD-29) | — | kept (SHLD-9) | kept (SHLD-10) |
| White text colour (`white-text`) | kept (SHLD-19) | n/a | n/a | kept (SHLD-30) | kept (SHLD-11) | n/a |
| External media (`external-media`) | — | n/a | n/a | kept (SHLD-30) | kept (SHLD-12) | n/a |
| Link title (`link-title`) | — | n/a | n/a | stripped (SHLD-30) | kept (SHLD-13) | n/a |
| Card data (`card-data`) | — | n/a | n/a | n/a | kept (SHLD-14) | n/a |

## Conclusions

Runs 2026-12-05/06 on amalraj21 (SHLD-1…30). Email HTML = a rendered HTML page pasted into Gmail's rich compose (Gmail cannot send raw HTML), so `display:none` content never reached the mail and tiny font has no ADF equivalent; both untested.

- **Every Unicode technique survives the portal and both APIs unchanged.** H1–H5 rules and the demo can rely on any intake channel.
- **Plain email strips U+200B but keeps U+200C** (the zero-width binary carrier is altered, 48→28). Detection still fires on the remaining zero-width run; decoding the hidden message from email-borne `zw` is not reliable. Corpus fixtures for the email channel use the altered form.
- **White text survives the portal editor (typed) and HTML email.** H6 is a real, customer-reachable channel, not API-only.
- **External media survives HTML email**: L-rules apply to customer email, not only to the API.
- **Link `title` is lost via HTML email**, and the portal cannot set it: L2 (link title) is API-only. Keep the rule, but the demo should not claim it from email.
- Card data is API-only, as expected.

