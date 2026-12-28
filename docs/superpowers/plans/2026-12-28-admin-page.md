# Admin Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: **approved by Mohanad on 28 December 2026**, with the proposed answers, to start after the debate between two subagents. What the debate changed is at the end.

**Goal:** One item in the admin menu, "Weekly check", opens a page that shows the newest saved check in plain words.

**Architecture:** `page.tsx` asks `GET /admin/weekly-check` once. `to-text.ts`, a plain function without React, turns the row into the exact sentences, and is where the tests are. `card.tsx` only draws them. A small script starts Medusa with the admin, so the page can be seen in a browser before the package exists.

**Tech Stack:** TypeScript (strict), React and Medusa UI as shipped by Medusa, Jest. Medusa 2.25.5 for development, 2.18.0 as the oldest version.

**Spec:** `docs/superpowers/specs/2026-12-28-medusa-plugin-design.md`: section 8 ("The page") and section 11 (step 4). The package and the README are step 5, with their own plan.

## Questions for Mohanad

Approving the plan accepts the proposed answers, unless you change one.

**The page**

| # | Question | Proposed answer |
|---|---|---|
| 1 | The design shows "fell **95%**", but this number is not saved. The row has only 200 and 10. "The page never calculates" and the design disagree here. | The page works it out from the two saved numbers. It decides nothing. The other way is to change the finished engine, the table and the route |
| 2 | Some saved names do not fit the approved sentences. "No category fell 95%" even reads as if nothing fell. | The words in the table "Special names" below |
| 3 | What does the page say while loading, and when the request fails? | "Loading…" and "The result could not be loaded. Reload the page to try again." |
| 4 | The section can fall while the store does not. The design only has "below". | "3.2% above its usual week" and "the same as its usual week" |
| 5 | The design says an old result is shown "with its date". Which date? | The day of the check: "Last checked on 28 Dec 2026. The check has not run since then." |
| 6 | Is the chart also shown for `whole_store` and `none`? Their 13 numbers are saved. | No. The design lists only sentences for them |
| 7 | May I add the packages below, and the preview script? | Yes to both |

**The three open points**

| # | Point | What I found | Proposed answer |
|---|---|---|---|
| 8 | `EUR` and `eur` count as two currencies | Medusa's order module writes the code in small letters when it creates an order, in 2.18.0 and 2.25.5 (source). So this only happens when old orders were written straight into the database. The finding stays right, but the money line disappears without a reason | Fix it: one line in `count.ts`, as countries already do. Task 5 |
| 9 | Dates depend on Swedish language data | Normal Node.js has it. A Node.js built with English only would write `12/28/2026`, the job would fail every hour, and the page would say "Not checked yet" for ever | Fix it: build the date from its parts, in English. Compared on this computer in 418 time zones: no difference. 100,000 dates take 0.3 seconds instead of 0.14. Task 6 |
| 10 | `CLAUDE.md` and `PROJECT_BRIEF.md` say the plugin code does not exist | Four lines are out of date | Change only these lines, at the end. The exact text is in Task 7 |

## Packages

All for development only, with exact versions. The store that installs the plugin already has its own copies. What the published package must declare is decided in step 5.

| Package | Version | Why | New download? |
|---|---|---|---|
| `react`, `react-dom` | 19.3.1 | The page, and starting the admin. pnpm hides Medusa's own copies from the project | No, already here through Medusa |
| `@types/react` | 19.3.4 | `pnpm typecheck` cannot read a `.tsx` file without it | Yes, types only |
| `@medusajs/admin-sdk` | 2.25.5 | `defineRouteConfig`, Medusa's documented way to add a menu item | Yes, small |
| `@medusajs/ui` | 4.3.12 | Medusa's own components | No, only declared |
| `@medusajs/js-sdk` | 2.25.5 | Sends the request with the store's own login method | No, only declared |

**Looked at and not needed:** `ts-node`, a chart package, `@medusajs/icons` (without an icon, Medusa shows its default one), `react-router-dom`, `vite`, `jsdom` and Testing Library.

**`@tanstack/react-query`:** Medusa's guide uses it, but this plan does not. In a store that uses pnpm without Medusa's extra settings, the page would stop with "No QueryClient set". It also keeps a cache, which our rules exclude. The page needs one request, so React's own `useEffect` is enough.

## How you will see the page before step 5

```
pnpm preview
```

1. It starts Medusa on this computer with a new temporary database and an invented store. It uses the same `.env` as the tests.
2. Open `http://localhost:9000/app`. The terminal prints an email and a password. Log in and click "Weekly check".
3. Press Enter in the terminal for the next state, then reload the page. All states of the design are there, and also Arabic names and a failed request.
4. Ctrl+C stops it and deletes the database.

It needs no `ts-node`: like `measure:reading`, it is plain Node with `@swc/core`. `medusa-config.ts` does not change. Medusa's test runner always turns the admin off, and the script turns it on again in memory, only for itself.

This is the real page in the real admin, but read from `src`. Installing it as a package in a new store is tested in step 5.

## What Medusa's documentation and source say today

Checked on 28 December 2026. "Source" means the published code of that version, read because the documentation does not say.

| Point | 2.18.0 | 2.25.5 |
|---|---|---|
| Page and menu item | `src/admin/routes/weekly-check/page.tsx`, a default export that is an arrow function, and `config = defineRouteConfig({ label })` | The same |
| React, Medusa UI | 18.3.1, 4.2.0 | 19.3.1, 4.3.12 |
| Styles | Tailwind 3 | Tailwind 4. Some class names changed, so the page only uses names that both have |
| `Container`, `Heading`, `Text`, `Table` | Exist | The same (source) |
| Request | `sdk.client.fetch`. It throws when the request fails | The same |
| Login method | `__AUTH_TYPE__` and `__JWT_TOKEN_STORAGE_KEY__` hold the store's choice. Medusa's own draft order plugin reads them (source) | The same |
| Starting the admin | Runs from `src/admin` when `NODE_ENV` is `development` (source) | The same (source) |
| pnpm | The guide asks for three more `public-hoist-pattern` lines | The same |
| Medusa UI inside Jest | Not checked | **Cannot be loaded:** one of its packages is ESM only. So the tests are on `to-text.ts`, and the drawing is checked in the browser |

## Global Constraints

- The page only reads `GET /admin/weekly-check`, once each time it opens. It never starts a check. Opening it must not write anything.
- `src/engine`, the table, the route, the job and `medusa-config.ts` do not change, except for the two small fixes in Tasks 5 and 6.
- One menu item, one page. No setting, no other route, no chart package. No outside requests.
- English only. The page says where, never why. The sentences are exactly those of the design, section 8, and of the tables below.
- It must work on Medusa 2.18.0 and 2.25.5, in the light and the dark theme.
- `medusa-config.ts` is only for tests, and the `medusa` command is not used.
- Expected texts are written by hand from the design. Never copy them from the code's output. Do not change a test to make it pass.
- **No commits.** Mohanad asks for them. After each task, show him the test output.

## Review Focus

Inputs the spec implies but does not spell out, most likely first. Each has a test or a check in the task named.

- **Names in Arabic:** "In ملابس › نساء. 10 lines" would show its parts in the wrong order. Each name keeps its own direction, and the sentence stays readable. Tasks 2 and 3.
- **The admin itself in Arabic, Hebrew or Persian:** Medusa then turns the whole page right to left. Our sentences are English, so the card stays left to right, and the newest week stays on the right. Task 3.
- **A section that stopped completely:** its bar must still be visible. Task 3.
- **A very small or an almost complete fall:** never "fell 0%", and never "fell 100%" while a line was still sold. Task 2.
- **A browser west of UTC:** `2026-12-21` must stay 21 Dec, not become 20 Dec. Task 2.
- **A usual week of 99.75 lines:** "about 100 lines. At least 100 are needed" contradicts itself. It says 99. Task 2.
- **The request fails**, for example because `db:migrate` was not run: a sentence, not an empty page. Task 3.
- **Exactly one line, or none:** "1 line this week", "0 lines this week". Task 2.

## Files

| File | Job |
|---|---|
| `src/admin/routes/weekly-check/page.tsx` | The menu item and the request. Loading and failed states |
| `src/admin/routes/weekly-check/to-text.ts` | From a row to the exact texts. No React |
| `src/admin/routes/weekly-check/card.tsx` | Draws the texts |
| `src/admin/routes/weekly-check/__tests__/to-text.unit.spec.ts` | The tests |
| `integration-tests/without-jest.js` | Runs Medusa's test runner in plain Node. Moved out of `reading-time.js`, so both scripts share it |
| `integration-tests/preview.js` | Starts the admin with an invented store |

Tasks 1 to 4 go in order. Tasks 5 and 6 depend on nothing. Task 7 is last.

---

### Task 1: The menu item in a real browser

This comes first because it is the part most likely to surprise us: the admin has never run in this project.

**Files:**
- Create: `src/admin/routes/weekly-check/page.tsx`, `integration-tests/without-jest.js`, `integration-tests/preview.js`
- Modify: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.json`, `integration-tests/large/reading-time.js`

**Interfaces:**
- Produces:

```js
// integration-tests/without-jest.js: reads .ts files, starts the runner, calls main, cleans up, ends the process
module.exports = function withoutJest(main, runnerOptions = {}) {}   // main receives { api, dbConnection, getContainer }
```

- [x] **Step 1: Install** the packages in the table with `pnpm add -D -E`. Then, in `pnpm-workspace.yaml`, add `@tanstack/react-query`, `react-i18next` and `react-router-dom` to `publicHoistPattern`, as Medusa's pnpm guide asks, and run `pnpm install`, because `pnpm add` does not apply it. In `tsconfig.json`, add `"jsx": "react-jsx"`. Add the script `"preview": "node --env-file=.env integration-tests/preview.js"`.
- [x] **Step 2: Verify that nothing else moved.** At the same time: `pnpm test` (151 pass), `pnpm typecheck` (no output), `pnpm test:integration` (24 pass).
- [x] **Step 3: Move** the `.ts` reader and the Jest hooks from `reading-time.js` into `without-jest.js`. Then `pnpm measure:reading`, alone: it still passes, under 120 seconds.
- [x] **Step 4: Write the first `page.tsx`:** a `Container` with the heading "Weekly check", and the `config` with the label "Weekly check".
- [x] **Step 5: Write `preview.js`.**
  - Before anything is loaded: `NODE_ENV` = `development`, `PORT` = `9000`, and `MEDUSA_WORKER_MODE` = `server`, so that the hourly job does not add a row to the preview. `without-jest.js` turns telemetry off.
  - In the runner's `beforeServerStart` hook, change the loaded `medusa-config.ts` object: `admin.disable = false`.
  - Create the user with the user module, and the password with the auth module's `register("emailpass", …)`. Link them with `app_metadata: { user_id }`, as `route.spec.ts` does.
  - No states yet. Print the address, the email and the password, and wait for Ctrl+C.
- [x] **Step 6: Verify in the browser.** `pnpm preview`, log in, click "Weekly check": the heading appears. Ctrl+C: the temporary database is gone. If the admin does not start, stop and show Mohanad the error. Do not add a package to get around it.
- [x] **Step 7: Show Mohanad** the page in his own browser.

---

### Task 2: From a row to words

**Files:**
- Create: `src/admin/routes/weekly-check/to-text.ts`
- Test: `src/admin/routes/weekly-check/__tests__/to-text.unit.spec.ts`

**Interfaces:**
- Consumes: the type `NewWeeklyCheck` from `src/modules/weekly-check/service.ts`, with `import type`, so no server code reaches the browser.
- Produces:

```ts
export type WeeklyCheckRow = NewWeeklyCheck & { id: string; created_at: string }
export type CardText = {
  week: string | null                                               // "Week of 21 Dec 2026"
  late: string | null                                               // only when the check is older than 9 days
  title: string
  details: string[]                                                 // sentences under the title
  bars: number[]                                                    // heights in percent of the highest week; empty: no chart
  facts: { name: string; value: string }[]                          // "Value" and "Whole store"
  categories: { name: string; current: string; usual: string }[]    // only for whole_store
  closing: string[]
}
export function toText(row: WeeklyCheckRow | null, now: Date): CardText
```

**Rules for numbers:** counts and money are rounded to whole numbers, percentages to one decimal at most, all with a comma for thousands. The usual count in "Too few sales" is rounded down. The fall in the title comes from `percentChange` in `src/engine/measure.ts`, the engine's own formula, with the unrounded numbers. It is shown as at least 0.1% and at most 99.9%, unless nothing was sold. The currency is in capitals. Dates look like `21 Dec 2026`.

**Special names.** `X` is the last name in the path, or the side.

| Saved | In the title | In "Start by looking at …" |
|---|---|---|
| no path, only a side | Sales | sales |
| path "No category" | Products without a category | products without a category |
| any other path | X | X |
| side "Abroad" | from abroad | abroad |
| side "Unknown channel" | from an unknown channel | in an unknown channel |
| side "Unknown country" | from an unknown country | in an unknown country |
| any other side | from X | in X |

- [x] **Step 1: Write the failing tests.** The base row is the design's picture: Clothing, Women, Dresses; Marketplace; 200 and 10; store −18.5; money 80,000 and 4,000 `egp`; history `198, 205, 190, 202, 210, 196, 188, 204, 201, 207, 195, 197, 10`; week `2026-12-21`; checked `2026-12-28T09:00Z`; `now` one hour later.

| `finding` | Expected |
|---|---|
| the base row | week "Week of 21 Dec 2026"; title "Dresses from Marketplace fell 95%"; details "In Clothing › Women. 10 lines this week, usually 200."; facts Value "4,000 EGP this week, usually 80,000 EGP" and Whole store "18.5% below its usual week"; closing "Start by looking at Dresses in Marketplace." and "This shows where sales fell, not why."; `late` null; no categories |
| Bags, no side, 100 → 40 | "Bags fell 60%"; "40 lines this week, usually 100."; "Start by looking at Bags." |
| only the side Egypt, 250 → 150 | "Sales from Egypt fell 40%"; "Start by looking at sales in Egypt." |
| No category, Abroad, 80 → 1 | "Products without a category from abroad fell 98.8%"; "1 line this week, usually 80."; "Start by looking at products without a category abroad." |
| Home, Unknown channel, 1902.25 → 0 | "Home from an unknown channel fell 100%"; "0 lines this week, usually 1,902."; "Start by looking at Home in an unknown channel." |
| store change 3.24; 0.04; −0.04 | "3.2% above its usual week"; "the same as its usual week" for both others |
| currency `null` | no "Value"; "Whole store" stays |
| history `12 × 200, 50` | bars `12 × 100, 25` |
| 4000.25 → 4000; 3000 → 1; 3000 → 0 | "fell 0.1%"; "fell 99.9%"; "fell 100%" |

| Other states | Expected |
|---|---|
| no row | "Not checked yet. The first check runs within an hour."; week and `late` null |
| `whole_store`, −24; Clothing 300 → 220, Home 200 → 160 | "The whole store was quieter: 24% below its usual week"; both categories with their numbers; no chart, no facts, no closing |
| `whole_store`, saved as Old 0 → 0, New 0.25 → 2, No category 150 → 100, Home 250 → 180 | the order Home, No category, New, Old: the largest usual count first, because the saved order is by ID. Every category is shown, also one that grew. "No category" stays as it is |
| `none` | "No clear drop this week." and "Small drops can be missed."; nothing else but the week |
| `not_enough_data`, 8 weeks; 1 week; 0 weeks | "Collecting history: 7 of 12 weeks."; "0 of 12" for both others |
| `not_enough_data`, 13 weeks, usual 60.4; 99.75 | "Too few sales to check: about 60 lines in a usual week. At least 100 are needed."; "about 99 lines" |
| checked exactly 9 days ago; 1 ms more | `late` null; "Last checked on 28 Dec 2026. The check has not run since then." with the rest of the text unchanged |

| Names | Expected |
|---|---|
| ملابس, نساء; side السوق | every name in the title, details and closing stands between the characters U+2068 and U+2069, which keep its direction apart from the sentence. All other tests remove these two characters before comparing |

- [x] **Step 2: Run** `pnpm test to-text`. Expected: FAIL, module not found.
- [x] **Step 3: Implement.** `week_start` is a calendar date, so it is formatted in `UTC`. `created_at` is a moment, so it is formatted in the browser's own time zone. `Intl` does both, with `en-GB` for dates and `en` for numbers.
- [x] **Step 4: Verify.** `pnpm test` and `pnpm typecheck` pass. Then once more in a western time zone, in PowerShell: `$env:TZ = "America/New_York"; pnpm test to-text; Remove-Item Env:TZ`. The same tests pass.

---

### Task 3: The card and the request

**Files:**
- Create: `src/admin/routes/weekly-check/card.tsx`
- Modify: `src/admin/routes/weekly-check/page.tsx`, `integration-tests/preview.js`

**Interfaces:**
- Consumes: `toText`, `CardText`, `WeeklyCheckRow` (Task 2), `saveOnce` from the module.
- Produces: `export const Card = ({ text }: { text: CardText }) => …`

- [x] **Step 1: Add the states to `preview.js`**, in this order: no row; the design's example; Arabic names with "Abroad"; `whole_store`; `none`; 7 of 12 weeks; too few sales; the example checked 10 days ago; and last, the table removed, so that the request fails. The Arabic state has a long name and stops at 0 lines. Each Enter deletes the rows, saves the next one with `saveOnce`, and prints the state's name. Enter is read with `process.stdin.on("data")`: `readline` would keep Ctrl+C for itself, and the database would stay.
- [x] **Step 2: Write `card.tsx`.** From top to bottom: "Weekly check" with the week on the right; `late`; the title; the details; the chart with "13 weeks" under it; the facts; the categories as a `Table` with the columns "Category", "Lines this week" and "Usually"; the closing. Empty parts are not drawn.
  - The `Container` has `dir="ltr"`.
  - Only Medusa UI components and Medusa's own colours, so the dark theme works by itself.
  - The chart is 13 `div`s with their height in percent. Weeks 1 to 12 use `bg-ui-tag-neutral-icon`, and the checked week `bg-ui-bg-interactive`. Medusa's own pages use both names in 2.18.0 and 2.25.5. A bar is at least 2 pixels high. The chart is hidden from screen readers, because the sentences already give its numbers.
- [x] **Step 3: Write the request in `page.tsx`.** One `sdk.client.fetch("/admin/weekly-check")` in `useEffect`. The SDK is set up as in Medusa's guide, with `__BACKEND_URL__ ?? "/"`, `__AUTH_TYPE__ ?? "session"` and `__JWT_TOKEN_STORAGE_KEY__ || undefined`, each declared at the top of the file. Leave out the guide's `debug` line: it does not compile here. Three states: loading, failed, and the card with `toText(weekly_check, new Date())`.
- [x] **Step 4: Verify.** `pnpm typecheck` and `pnpm test` pass. Then `pnpm preview`, for all nine states:

| Check | Expected |
|---|---|
| The words | the same as in Task 2's tables |
| Arabic names | the path reads in the right order, and "10 lines" stays together |
| The failed request | the sentence of question 3, with the heading still there |
| The admin's language set to Arabic | the card stays left to right, with the newest week on the right |
| Light and dark theme; a narrow window; the long name | everything can be read, and nothing is cut off |
| Ctrl+C after some Enters | the temporary database is gone |
| The browser's network list | the page itself only asks for `/admin/weekly-check`. In the preview it asks twice, because React runs effects twice during development |

- [x] **Step 5: STOP and show Mohanad** a picture of each state, and let him try it. The look is his decision.

---

### Task 4: Medusa 2.18.0

**Files:** none in the project.

- [x] **Step 1: Copy** the project without `node_modules` to the scratch folder, as in step 3. Install there: the Medusa packages, `@medusajs/admin-sdk` and `@medusajs/js-sdk` at 2.18.0, `@medusajs/ui` 4.2.0, `react` and `react-dom` 18.3.1, `@types/react` 18.3.33.
- [x] **Step 2: Run** `pnpm typecheck`, `pnpm test` and `pnpm test:integration` there, at the same time. Expected: the same numbers as in the project.
- [x] **Step 3: Run** `pnpm preview` there and repeat the browser checks of Task 3. If something differs, stop and show Mohanad.

---

### Task 5: One currency, however it is written (question 8)

**Files:** Modify `src/check/count.ts`. Test: `src/check/__tests__/count.unit.spec.ts`

- [x] **Step 1: Add the failing test** to the list of currencies: "one currency, written differently": one order `EUR`, one `eur` → `eur`. Run `pnpm test count`. Expected: FAIL, received `null`.
- [x] **Step 2: Implement:** add the code to `currencies` in lower case.
- [x] **Step 3: Verify.** `pnpm test` and `pnpm typecheck` pass.

---

### Task 6: Dates without Swedish (question 9)

**Files:** Modify `src/check/weeks.ts`. Test: `src/check/__tests__/weeks.unit.spec.ts`

- [x] **Step 1: Add the failing test:** "does not need Swedish language data". Replace `Intl.DateTimeFormat` for this test with one that always answers in `en-US`, as a Node.js with English only does. `dateIn("UTC")` of `2026-12-27T22:30Z` → `2026-12-27`. Run `pnpm test weeks`. Expected: FAIL, received `12/27/2026`.
- [x] **Step 2: Implement:** `en-US` with `formatToParts`, then join year, month and day. Still one formatter for each call of `dateIn`, not one for each order. Remove the comment about Swedish dates.
- [x] **Step 3: Verify.** `pnpm test` and `pnpm typecheck` pass. The other date tests are unchanged.

---

### Task 7: The documents (question 10)

**Files:** Modify `CLAUDE.md`, `docs/PROJECT_BRIEF.md`, `docs/superpowers/specs/2026-12-28-medusa-plugin-design.md`

- [x] **Step 1: Change these lines,** and nothing else in the first two files:

| Where | Now | New |
|---|---|---|
| `CLAUDE.md`, line 5 | "Current stage: the engine is finished (`src/engine`). The plugin needs its own approved plan first. Do not write plugin code or install packages until Mohanad says so in this session." | "Current stage: steps 1 to 4 of the design's section 11 are finished: engine, accuracy tests, job with table and route, page. Step 5, the package and README, needs its own approved plan first. Do not start it or install packages until Mohanad says so in this session." |
| `CLAUDE.md`, line 129 | "The engine is finished. The rest of `src` does not exist yet." | "Both exist. `src/check` reads and counts the orders, and `src/admin` is the page." |
| `PROJECT_BRIEF.md`, line 3 | "Status: design approved, no code written yet." | "Status: steps 1 to 4 of the design's build order are finished. The package and README are next." |
| `PROJECT_BRIEF.md`, line 184 | "**Not tested:** a second real store, Medusa, Render, Neon, webhook retries, and any API code." | "**Not tested:** a second real store, Render, Neon, webhook retries, and the API of stage two. The plugin was tested inside Medusa 2.18.0 and 2.25.5." |

- [x] **Step 2: Add the accepted answers 1 to 6** to section 8 of the design, marked **[Decided]**, so that it matches the page.
- [x] **Step 3: Show Mohanad the difference** (`git diff`).

---

## When all tasks are done

1. Run at the same time: `pnpm test`, `pnpm typecheck`, `pnpm test:accuracy`, `pnpm test:integration` and `pnpm test:large`. Show Mohanad the output.
2. A reviewer that did not write the code checks it against this plan, section 8 of the design, and `CLAUDE.md`.
3. Stop. The package and the README (step 5) get their own plan. It must also decide which of these packages the plugin declares, and test the page as an installed package.

## Changes made while building

**From the debate** (two subagents, one round, 28 December 2026). Both agreed with the plan on the percentage, the request, the tests and the preview. They found:

- The admin in Arabic, the invisible bar, "fell 0%" and "fell 100%", and the unsorted `whole_store` table. All are now in Tasks 2 and 3.
- **Names such as "No category":** should the saved names change, or should the page reword them? After reading each other, both changed sides, so there was no winner. The page rewords them: this keeps the approved words of the design and the finished tests. The table "Special names" stays. A real channel called "Abroad" would also be reworded, because the row does not save whether a side is a channel or a country.
- `pnpm add` alone does not apply the new hoist lines, and `readline` would break Ctrl+C.

**From the review** (a subagent that did not write the code). Nothing serious, eight small points. Fixed, each after a failing test or a failing run:

- Pressing Enter quickly could crash the preview and leave its temporary database behind. The states now follow one another.
- The tests did not protect the two time zone rules when they ran east of UTC. `jest.config.js` now sets New York, and one test was added.
- "About 1 lines", and "100% below its usual week" while something was sold.
- An error on the page now also appears in the browser's console.

Not changed:

- A section that goes from 200.25 to 200 lines while the rest of the store grows says "fell 0.1%" above "200 lines this week, usually 200". It is rare.
- "Dresses from United States" has no "the". The design's sentence does not know which countries need it.

**Medusa 2.18.0:** the same test results as 2.25.5, and all nine states show the same words.
