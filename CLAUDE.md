# CLAUDE.md — Injection Shield

Forge app for Jira Service Management that detects and neutralizes hidden prompt-injection content in customer-written tickets before AI tools read it. Codegeist 2026 entry. Deadline: **2026-12-22 12:00 PST**.

## Source-of-truth documents

Read the relevant parts before working; do not re-read everything every session.

| File | Holds | Precedence |
| --- | --- | --- |
| `PROJECT_CONCEPT.md` | Why: problem, user, scope, limits | Context only |
| `PRD.md` | What: requirements (`FR-*`, `NFR-*`), acceptance criteria (`AC-*`), priorities | Wins on scope and priority |
| `SPEC.md` | How: algorithms, types, manifest, contracts | Wins on technical detail |
| `UPGRADE-v1.1.md` | Changes U-1…U-11: Custom UI, X-ray, Rovo/MCP, contamination trace, LLM layer | **Overrides PRD and SPEC where they conflict** |
| `docs/PROGRESS.md` | Current phase, task checklist, decisions, open issues | Always read first |
| `docs/verification.md` | Results of Phase 0 platform checks (V-1…V-14) | Overrides SPEC where a check failed |

If documents conflict, stop and ask. Do not silently pick one.

## How we work: one phase at a time

1. **Start of every session:** read `docs/PROGRESS.md`. Work only on the phase marked `IN PROGRESS`.
2. **Plan before code:** at the start of a phase, read the SPEC sections listed for that phase in PROGRESS.md, then present a short plan (files to create/change, tests to write, open questions). Wait for my approval before writing code.
3. **Stay inside the phase.** Do not start tasks from later phases, even small ones. If you notice something needed later, add it to "Open issues" in PROGRESS.md.
4. **Small steps:** implement one task at a time; run tests after each; commit after each task passes.
5. **Phase gate:** when all tasks in the phase are done, run the full check (`npm run typecheck && npm run lint && npm test`), update PROGRESS.md (tick tasks, add decisions, set phase to `REVIEW`), and stop. Summarize what was built, what was verified, and what is left. Do not start the next phase until I say so.
6. **Never mark a task done** if tests fail, a step was skipped, or behaviour was not verified.

## Commands

| Purpose | Command |
| --- | --- |
| Install | `npm ci` |
| Type check | `npm run typecheck` |
| Lint | `npm run lint` (includes `forge lint`) |
| Unit tests | `npm test` / `npm run test:cov` |
| Corpus fixtures | `npm run fixtures` |
| Detection report | `npm run measure` |
| Build Custom UI (Phase 6+) | `npm run build:ui` (runs before every deploy) |
| Deploy to dev | `npm run deploy:dev` |
| Logs | `forge logs -e development` |

**I run these myself** (they need my login or interactive input): `forge login`, `forge register`, `forge install`, `forge tunnel`, creating Jira sites and customer accounts, and anything with my API tokens. When a step needs one of these, tell me the exact command and wait.

## Architecture rules (non-negotiable)

- `src/engine/**` is pure TypeScript: no `@forge/*`, no `node:*`, no network, no clock, no randomness. Same input → same output.
- Handlers in `src/handlers/` stay thin; logic lives in `src/pipeline/`, `src/storage/`, `src/jira/`, `src/extractors/`.
- All work on one issue goes through the queues with concurrency key `issue-<issueId>` (limit 1).
- Store the original before any rewrite; never rewrite if storing fails. Re-check the content hash before writing.
- Attachments are never modified.
- No egress: no `external.fetch`, no remotes, no external AI calls. Atlassian-hosted Forge LLMs (`@forge/llm`) are not external; use them only as UPGRADE U-9 allows.
- Use only Forge APIs that exist. If a signature in SPEC does not compile, check the package's type definitions and adapt; record the change in PROGRESS.md "Decisions".

## Security and privacy rules

- Resolvers authorize server-side on every call. Issue IDs come from `req.context.extension.issue.id`, never from the payload. Admin calls require `ADMINISTER`; restore/confirm require `EDIT_ISSUES`.
- Never log ticket text, payloads, URLs, hosts, filenames, names or emails. Use `lib/log.ts` only.
- Render untrusted content as plain text only (escaped `⟦U+XXXX⟧` tokens), never as HTML or ADF.
- Regexes use bounded quantifiers only; every new regex gets a 100 KB adversarial-input test.
- No `eval`, `new Function`, child processes or dynamic `require`.

## Code conventions

- TypeScript strict, `noUncheckedIndexedAccess`. No `any`; use `unknown` and narrow.
- String offsets are UTF-16 code units; iterate code points with `for…of` / `codePointAt`.
- Engine returns values, it does not throw for expected cases.
- Tests sit next to code as `*.test.ts` (Vitest). Engine coverage ≥ 90% lines.
- Small files, clear names, no dead code, no commented-out code.
- UI (from Phase 6): Custom UI with React + Vite under `static/`, Atlassian Design System `@atlaskit/*` components, styled with design tokens only (no hex colours), `view.theme.enable()` before first render. No external fonts/CDNs. Never `dangerouslySetInnerHTML`. The issue-context status lozenge stays native (`dynamicProperties`).
- Rovo actions and MCP tools: inputs come from a model and may be wrong; validate them, authorize with the invoking user's `context.accountId` via `asUser()`, and never return raw ticket payloads or decoded hidden text in action output.
- Copy and docs follow the messaging rules in UPGRADE U-1 (never "Rovo is vulnerable").

## Git

- One branch per phase: `phase-<n>-<short-name>`. I merge to `main` after review.
- Commit after each completed task: `feat(engine): H1 tag-character rule` / `test(...)` / `fix(...)` / `docs(...)`.
- Never commit secrets, `.env`, or tokens. Never force-push.

## Updating PROGRESS.md

After every task: tick it. When you make a choice not covered by the docs, add one line under "Decisions" (date, decision, reason). When something is blocked or deferred, add it under "Open issues". Keep entries short.

## When unsure

Ask one specific question rather than guessing, especially about scope, platform behaviour marked [VERIFY], or anything that changes data in Jira.
