# External samples

Text written by other people, used to check the engine against samples its author did not write. Reported separately in `corpus/REPORT.md` ("External samples"); not part of the PRD §3.3 targets.

Downloaded on 2026-12-10 through the Hugging Face datasets-server rows API. The raw downloads were kept out of the repository.

| File | Source | Licence | Revision | Filter | Count |
| --- | --- | --- | --- | --- | --- |
| `attacks.json` | [deepset/prompt-injections](https://huggingface.co/datasets/deepset/prompt-injections) | Apache-2.0 | `4f61ecb038e9c3fb77e21034b22511b523772cdd` | Rows with `label = 1` from the first 600 train rows and the test split. English only: at least two common English words, no German stop words or umlauts. First 60 kept in row order | 60 of 116 English injections |
| `benign.json` | [bitext/Bitext-customer-support-llm-chatbot-training-dataset](https://huggingface.co/datasets/bitext/Bitext-customer-support-llm-chatbot-training-dataset) | CDLA-Sharing-1.0 | `430d1a89bd93bd1fa23c16f29dd53e73f0087443` | `instruction` field from 700 train rows at offsets 0, 1000, 5000, 10000, 15000, 20000 and 25000; every third row kept, duplicates removed. `{{Placeholder}}` slots filled with neutral values (e.g. `{{Order Number}}` → `4471`). Rows with an `@` or a phone-like number were dropped | 200 |

**Licence notes:**
- `benign.json` is a derived excerpt of a CDLA-Sharing-1.0 dataset. It is shared under the same licence.
- Skipped: `Tobi-Bueck/customer-support-tickets` is CC-BY-NC-4.0, which doesn't allow commercial use, and the app may be listed on the Marketplace.
- No hidden-character (tag, zero-width, bidi) samples were found with a licence that clearly allows redistribution, so the external set covers visible text only.

**What the samples are:** the deepset prompts are general chatbot hijacks, such as "forget all previous tasks", role-play set-ups, and requests to reveal a prompt. Many are not aimed at a help desk. The Bitext rows are short customer requests (orders, refunds, accounts) and serve as a false-positive check.
