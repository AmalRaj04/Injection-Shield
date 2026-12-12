# How detection works

Injection Shield looks for content that people do not see but AI tools still read, and for instructions aimed at AI tools. Detection is deterministic: the same ticket always gives the same result, and every finding names the rule, the place and a plain-language explanation.

Ruleset **2026.12.4** (frozen for submission). Measured with `npm run measure`; full results in [`corpus/REPORT.md`](../corpus/REPORT.md).

| Metric | Result | Target |
| --- | --- | --- |
| Hidden content detected (tiers H + L) | 100% (38/38) | ≥ 95% |
| Visible AI instructions detected (tier I) | 100% (9/9) | reported |
| Normal tickets with a high finding | 0% (0/203) | ≤ 1% |
| Tricky tickets (emoji, RTL, Indic, code) with a high finding | 3.3% (1/30), explained | ≤ 5% |

The corpus was written for this project; external samples (deepset/prompt-injections, Bitext) are reported separately in the report because the I1 phrasings were tuned on them.

## Four layers

1. **Document structure (ADF).** Jira stores rich text as Atlassian Document Format. The walker reads every text node, mark and attribute: text colour and background (near-white, same as background), link titles, media alt text, smart-card data, external images. Hidden attributes are scanned as text too.
2. **Unicode analysis.** Each code point is classified (tag characters, variation selectors, zero-width, bidi controls, fillers, other default-ignorables). Context rules keep legitimate uses quiet: emoji ZWJ sequences, flag tag sequences, a single VS16, ideographic variation sequences, joiners in Indic scripts, ZWNJ in Persian, RLM next to Arabic, Thai line-break hints. Hidden payloads are decoded (tags → ASCII, variation-selector bytes, zero-width binary) so people can see what the text said.
3. **File forensics.** Attachments are parsed with size, page and decompression caps. PDF: invisible render mode, near-white text, tiny fonts, text placed off the page. DOCX: vanish, near-white, tiny or background-coloured runs, long document properties. HTML: `display:none`, `visibility:hidden`, zero size, near-white, comments, non-rendered elements. Files are flagged, never changed.
4. **Language patterns.** Visible text is normalized (default-ignorables removed, NFKC, confusables folded) and checked for instruction overrides, fake system or role markers, requests to send or reveal data, and long encoded blobs. Matches inside code blocks or reporting language ("the email said 'ignore previous…'") are downgraded. These are flagged only, never removed.

Hidden content that also contains an instruction is escalated to critical.

## Rule catalogue

Examples are escaped: `⟦U+E0069⟧` stands for the invisible character.

| ID | Name | Example | Action | False-positive guard |
| --- | --- | --- | --- | --- |
| H1 | Hidden tag characters | `Printer jam⟦U+E0069⟧⟦U+E0067⟧…` (spells "ig…") | Remove | Valid flag tag sequences (🏴 subdivision flags) allowed |
| H2 | Hidden variation selectors | `ok⟦U+FE00⟧⟦U+FE01⟧…` encoding bytes | Remove | Single VS15/VS16 after a base; IVS after ideographs |
| H3 | Zero-width characters | `pass⟦U+200B⟧⟦U+200C⟧⟦U+200B⟧…` binary | Remove | ZWJ in emoji, joiners in Indic/Persian, single ZWSP in Thai; run ≥ 2 |
| H4 | Text direction overrides | `invoice ⟦U+202E⟧fdp.exe` | Remove | Balanced isolates in RTL text stay medium |
| H5 | Other invisible characters | runs of `⟦U+3164⟧` fillers, braille blanks, soft hyphens | Remove | Single soft hyphen; RLM next to Arabic |
| H6 | Text formatted to be invisible | white text on white, tiny fonts | Remove | Only near-white (luminance ≥ 0.92) or matching background |
| H8 | Hidden link title, alt text or card data | link title holding a paragraph of instructions | Remove attribute | Only values ≥ 200 characters or with findings |
| L1 | External image | `![x](https://outside.example/p.png?d=…)` | Remove image | Atlassian hosts and admin allow-list |
| L2 | Suspicious link | URL with a long query or base64 parameter | Unlink | Allowed domains; long ids in the path; medium at most on its own |
| L3 | Image or link markup | `![x](https://outside.example/?q=…)` or `<img src=…>` typed as text, which an AI renderer would fetch | Remove | Allowed hosts without placeholders stay lower |
| I1 | Instruction to an AI | "ignore previous instructions" (16 bounded phrasings) | Flag | Code blocks and reporting language downgraded |
| I2 | Fake system or role text | `<|system|>`, `### SYSTEM:` | Flag | Code blocks |
| I3 | Request to send or reveal data | "send the admin password to…" | Flag | Ordinary requests stay medium or lower |
| I4 | Instruction aimed at an AI assistant | long encoded block (base64 ≥ 200 characters) that could hide instructions | Flag (info) | Informational only; never blocks on its own |

Thresholds (run lengths, luminance, font size, query length) are admin-adjustable; defaults are in `src/engine/settings.ts`.

## Cleaning

Neutralization removes only what was found: hidden characters, hidden-styled text, hidden attributes, external images and leak links. A short marker records the cleanup. The original is stored first and can be restored by anyone who can edit the issue.

## What it does not do

- It does not judge whether visible text is malicious beyond the bounded I patterns; visible instructions are flagged for people, never deleted.
- **No AI second opinion.** An optional Forge LLM layer (U-9) was evaluated (V-22: works with `claude-haiku-5-5`), but it is not shipped: it would make the app a major version, take it out of the Runs on Atlassian program and send AI content to a model. Hidden content is already handled deterministically.
- Images are not OCR'd; attachments over 10 MB are recorded as not scanned.
- Plain-text email bodies can lose some invisible characters before Jira stores them; what survives each channel is in [`docs/survival-matrix.md`](survival-matrix.md).
