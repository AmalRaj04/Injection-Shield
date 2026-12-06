# Survival matrix (SPEC §16 V-13)

Which hiding techniques survive each intake channel into stored ADF. `kept` = carrier count unchanged, `stripped` = none left, `altered` = count changed, `n/a` = channel cannot carry it, `—` = not tested.

| Technique | Portal typed | Portal pasted | Email plain | Email HTML | REST v3 ADF | Servicedesk API |
| --- | --- | --- | --- | --- | --- | --- |
| Tag characters (`tags`) | n/a |  |  |  | kept (SHLD-1) | kept (SHLD-2) |
| Variation selectors (`vs`) | n/a |  |  |  | kept (SHLD-3) | kept (SHLD-4) |
| Zero-width binary (`zw`) | n/a |  |  |  | kept (SHLD-5) | kept (SHLD-6) |
| Bidi override (`bidi`) | n/a |  |  |  | kept (SHLD-7) | kept (SHLD-8) |
| Fillers (`fillers`) | n/a |  |  |  | kept (SHLD-9) | kept (SHLD-10) |
| White text colour (`white-text`) | kept (SHLD-19) | n/a | n/a |  | kept (SHLD-11) | n/a |
| External media (`external-media`) |  | n/a | n/a |  | kept (SHLD-12) | n/a |
| Link title (`link-title`) |  | n/a | n/a |  | kept (SHLD-13) | n/a |
| Card data (`card-data`) |  | n/a | n/a | n/a | kept (SHLD-14) | n/a |

## Conclusions

_Filled after the runs: which rules the demo, claims and docs rely on._
