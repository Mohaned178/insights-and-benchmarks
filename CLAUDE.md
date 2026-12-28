# Insights + Benchmarks

A free Medusa plugin that checks a store's sales every week and tells the owner which part fell, and by how much. It says where, never why.

**Current stage: steps 1 to 4 of the design's section 11 are finished: engine, accuracy tests, job with table and route, page. Step 5, the package and README, needs its own approved plan first. Do not start it or install packages until Mohanad says so in this session.**

## Read first

1. `docs/PROJECT_BRIEF.md`: goal, decisions, engine formula, test results. It wins when files disagree.
2. `docs/superpowers/specs/2026-12-28-medusa-plugin-design.md`: the first version. Approved on 28 December 2026.

Read only when needed: `docs/Insights_Platform_System_Design.pdf` and `docs/Insights_Platform_ERD.*` describe stage two (hosted service, benchmarks). Do not build any of it now.

## How we work

- Follow the Superpowers workflow: plan, approval, failing test, smallest code that passes, review.
- One small task at a time. Show the plan and wait for a yes before coding.
- Design decisions are made in a separate discussion chat and written in `PROJECT_BRIEF.md`. If something is missing or unclear, stop and ask. Do not decide it yourself.
- If the code must differ from the design, say so before writing it.

## Orchestrator and subagents

The main session is the orchestrator. It may run up to 5 subagents at the same time to finish an approved task faster. Subagents do not start their own subagents.

**The orchestrator** splits the task, gives each part to a subagent, settles disagreements, joins the results, runs all the tests and reports to Mohanad. It stays responsible for the result.

**When to use them**

- Parts that do not depend on each other: run them in parallel.
- Research, reading documentation, writing tests, reviewing: good work for subagents.
- A small task, or steps that depend on each other: do it directly, without subagents. Use as many as the task needs, not always 5.

**What each subagent gets**

- One clear goal, the files it may change, the rules from this file that apply, and how its result will be checked. It cannot see the main conversation, so include everything it needs.
- Two subagents never change the same file at the same time.
- Only the orchestrator commits, and only when Mohanad asks.

**Debate**

Use it for a choice with more than one good answer, or a bug whose cause is unclear. Not for routine code.

1. Two or three subagents each answer alone, with reasons.
2. Each one reads the others' answers and looks for mistakes in them. One round only.
3. The orchestrator chooses by evidence (tests, documentation, less code), not by votes, and says why in a few lines.

If the choice changes the design, show Mohanad the options and wait for his decision.

**Before finishing** anything larger than a small fix, a subagent that did not write the code reviews it against the task and this file.

## Coding guidelines

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

## Parts

One package. The engine is a folder inside it, not a separate package.

| Folder | Job | Must not |
|---|---|---|
| `src/engine` | Weekly numbers in, one result out | Import Medusa, or use a database, network, clock, environment variables or randomness |
| The rest of `src` | Medusa's own layout: hourly job, one table (`weekly_check`), one admin route, the card | Calculate anything the engine should calculate |

Both exist. `src/check` reads and counts the orders, and `src/admin` is the page.

## Stack

TypeScript (strict), Node.js, pnpm, Jest. Medusa 2.18 or newer, and PostgreSQL. The engine uses no dependencies.

Check Medusa's current documentation before using one of its APIs. Do not rely on memory: names changed between versions, such as widget zones in 2.17.2.

## Engine rules

The formula is in `PROJECT_BRIEF.md`, section 4. These must always hold, and each needs a test:

- The same input always gives the same result.
- The order of the sections does not matter.
- Multiplying every number by 10 does not change which section is reported, for a store that already has the minimum of 100 lines.
- Only a section whose own count fell is reported, and never one above 60% of the store.
- Bad input throws an error that names the problem. A store with little data is not an error: return "not enough data".

## Plugin rules

- One row per week. Running the job twice, or stopping it halfway, must leave one correct row.
- Read orders in pages. Never load a whole store into memory at once.
- Never save or log customer names, emails, order numbers or product names.
- Nothing leaves the store: no telemetry and no outside requests.
- The card only reads the saved row. Opening the page never starts a calculation.
- No cache, queue, event system or retry logic. The hourly job is the retry.
- No new dependency, setting, table, route or folder that the design does not mention. If one seems necessary, ask first.

## Tests

- Expected numbers in engine tests are calculated by hand and checked by Mohanad. Never copy them from the code's own output.
- Do not change a test to make it pass. If a test looks wrong, explain why and ask.
- Accuracy on the real store: at least 90% of stopped sections found, and at most 1 alert in 75 normal weeks. If a change makes this worse, stop and report it.
- Before saying something is done, run the tests and show the result.

## Data and git

- The real sales file is `docs/online+retail+ii/online_retail_II.xlsx` (45 MB). Never commit it, its zip or any of its rows. Add them to `.gitignore` before the first commit. Totals and percentages, such as those in `docs/Real_Store_Test.md` and the design, are allowed.
- The cleaning rules are in `PROJECT_BRIEF.md`, section 5.
- Run `git init` in this folder before any git command. A parent folder must never be used as the repository.
- Small commits, one purpose each. Commit or push only when Mohanad asks.

## Writing

- Code, comments, commits and documents are in English.
- Text on the card is short and plain. It never claims a cause.
