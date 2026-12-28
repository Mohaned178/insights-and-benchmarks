# Hourly Job, Table and Route Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: **approved by Mohanad on 28 December 2026**, with the proposed answers. On the same day he raised the reading limit to two minutes (Task 1, step 8).

**Goal:** Inside Medusa, an hourly job checks the last finished week once, saves one row, and `GET /admin/weekly-check` returns the newest row.

**Architecture:** The job reads 13 weeks of orders page by page through Medusa's Query, and adds each page to counts in memory. The finished engine decides. One insert at the end saves the result in `weekly_check`, a table owned by a small Medusa module that also holds the two settings.

**Tech Stack:** TypeScript (strict), Node.js, pnpm, Jest, Medusa 2.25.5 for development, PostgreSQL 18 on this computer.

**Spec:** `docs/superpowers/specs/2026-12-28-medusa-plugin-design.md`: sections 6, 7, 8 (not the page), 10 (points 4, 5 and 7) and 11 (step 3). The page, the package and the README are steps 4 and 5, with their own plans.

## Questions for Mohanad

Approving the plan accepts the proposed answers, unless you change one.

| # | Question | Proposed answer |
|---|---|---|
| 1 | The design stops Medusa on a wrong setting **value**. What about a wrong **name**? `timeZone` is an easy mistake, and the store would silently run in UTC. | Stop too, and name the unknown setting |
| 2 | The design covers "two or more channels" and "one channel". What if **no** order has a channel? | Treat it like one channel: split by country |
| 3 | The large store in section 10, point 7 has 100,000 orders in 13 weeks. How many lines, and how much history? | 3 lines in each order, and 300,000 older orders, because reading passes over them too |
| 4 | Categories the owner has hidden (inactive or internal) | They count like any other. The owner sees them in the admin |
| 5 | New folders: `src/check` (reading and counting) and `integration-tests` (Medusa's own name for it) | Yes to both |
| 6 | Tests need your local PostgreSQL user, and it must be allowed to create databases | You write `DB_USERNAME` and `DB_PASSWORD` in a `.env` file. Git ignores it from Task 1 |

**Differences from the design, to know before approving**

- The table gets four more columns than section 8 lists. Medusa adds `updated_at` and `deleted_at` to every table, and `raw_usual_money` and `raw_week_money` to every money column. The route does not return them.
- Medusa logs a failed job's error text itself. A database error can contain order IDs, so the job replaces the text with the error's name, its database code and its code location.
- Medusa 2.25.5 needs Node.js 22.22 or newer. This computer has 24.21.

## What Medusa's documentation and source say today

Checked on 28 December 2026. The newest version is 2.25.5. "Source" means Medusa's code at that version, read because the documentation does not say.

| Point | Result |
|---|---|
| Jobs | `src/jobs/*.ts` exports an async function and `config = { name, schedule }`. A plugin's jobs run without setup, only in `shared` or `worker` mode. Failed runs are not retried, and two runs may overlap |
| Settings | A plugin's `options` go to all its modules. A module loader that throws stops the start. `db:migrate` does not run loaders (source) |
| Pages | `query.graph` with `take` and no `skip` does not count all rows. Filters accept `$gt`, `$gte`, `$lt` |
| Order date | Still no index on `created_at` (source), and creating an order still has no date field (source) |
| Edited orders | `items.quantity` and `items.unit_price` hold the current version. **2.18.0 and 2.25.5 load them differently** (source), so Task 8 also runs the tests on 2.18.0 |
| Line → product | Query can follow `items.product`, but doing that on every line is slow, so each product is looked up once by its ID. A deleted product is not returned |
| Unique column | A second insert fails with "already exists" (source). There is no built-in "ignore" |
| Tests | `medusaIntegrationTestRunner` starts a real Medusa with its own database and drops it afterwards. It reads `medusa-config.ts` and `src` from the project's root |
| pnpm | Medusa's guide puts `public-hoist-pattern` in `.npmrc`. The installed pnpm 12 ignores it there, so it goes in `pnpm-workspace.yaml` |

## Global Constraints

- `src/engine` does not change. Nothing outside it decides which section fell.
- Never save or log customer names, emails, order numbers or product names. Never read them either.
- Orders are read in pages. Each page is counted, then released.
- No workflow, cache, queue, event, retry or lock. No outside requests.
- One table, one route, one job, two settings: `timezone` (default `UTC`) and `weekStart` (default `monday`).
- "Usual" always means the average of the previous 4 weeks.
- New packages, all development only and exactly 2.25.5: `@medusajs/framework`, `@medusajs/medusa`, `@medusajs/cli`, `@medusajs/test-utils`. Nothing else; the README and `peerDependencies` belong to step 5.
- Expected numbers are worked out by hand. Never copy them from the code's output. Do not change a test to make it pass.
- `pnpm test` stays free of any database. Tests that need one live in `integration-tests`.
- **No commits.** Mohanad asks for them. After each task, show him the test output.

## Review Focus

Inputs the spec implies but does not spell out, most likely first. Each has a test in the task named.

- **A setting is misspelled, or comes from an environment variable that is not set:** `timeZone` stops the start; `timezone: undefined` means UTC, never the server's own zone. Task 2.
- **Country codes from imported orders (`EG`, an empty text, `egypt`):** `EG` and `eg` are one country, empty is "Unknown country", and `egypt` does not crash the check every hour. Tasks 4 and 6.
- **No order has a channel:** split by country, no crash. Task 4.
- **A line without a price or a product, such as a custom item:** counts under "No category", with money 0. Task 4.
- **An old store with no orders in the 13 weeks:** "too few sales" with 13 zeros and no money, not "collecting history". Tasks 4 and 6.

## Files

| File | Job |
|---|---|
| `src/check/read-orders.ts` | Pages of orders, and the oldest order's date |
| `src/check/settings.ts` | Defaults and checks of the two settings |
| `src/check/weeks.ts` | Dates in the store's time zone, the last finished week |
| `src/check/categories.ts` | From a product's categories to one path |
| `src/check/count.ts` | From pages of orders to the engine's sections, with money |
| `src/check/to-row.ts` | From the engine's result to a row, with names |
| `src/check/run-check.ts` | Joins the steps |
| `src/modules/weekly-check/` | `index.ts`, `service.ts`, `models/weekly-check.ts`, `loaders/check-settings.ts`, `migrations/` |
| `src/jobs/weekly-check.ts` | The schedule. Calls `runCheck` |
| `src/api/admin/weekly-check/route.ts` | The route |
| `medusa-config.ts` | Starts Medusa for the tests. Not published |
| `integration-tests/` | `jest.config.js`, `setup.js`, `orders.ts` (creates test orders), `http/` and `large/` |
| `src/check/__tests__/` | One `*.unit.spec.ts` for each file in `src/check` that needs no database |

Tasks 2 and 3 do not depend on each other. All others go in order.

---

### Task 1: Medusa in the project, reading orders, and the reading time

This comes first because a slow result puts the whole approach in doubt (design, Call 25).

**Files:**
- Create: `src/check/read-orders.ts`, `medusa-config.ts`, `integration-tests/jest.config.js`, `integration-tests/setup.js`, `integration-tests/orders.ts`
- Modify: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.json`, `.gitignore`
- Test: `integration-tests/http/read-orders.spec.ts`, `integration-tests/large/reading-time.js`

**Interfaces:**
- Produces:

```ts
// src/check/read-orders.ts
export type Query = Pick<RemoteQueryFunction, "graph">        // from @medusajs/framework/types
export type OrderRow = {
  id: string
  created_at: Date | string
  status: string
  is_draft_order: boolean
  sales_channel_id: string | null
  currency_code: string
  shipping_address: { country_code: string | null } | null
  items: { quantity: number; unit_price: number | null; product_id: string | null; product?: { id: string; categories: { id: string }[] } }[]
}
export function readOrders(query: Query, from: Date, to: Date, pageSize?: number): AsyncGenerator<OrderRow[]>   // from ≤ created_at < to
export function oldestOrderDate(query: Query): Promise<Date | null>      // of the orders that are not cancelled and not drafts

// integration-tests/orders.ts
export type TestOrder = {
  date: string; channel?: string; country?: string; currency?: string; status?: string; draft?: boolean
  lines: { product?: string; quantity?: number; price?: number }[]       // channel and product are IDs
}
export function createOrders(container: MedusaContainer, db: any, orders: TestOrder[]): Promise<string[]>       // IDs, in the same order
```

- [x] **Step 1: Set up.**
  - Add `.env` to `.gitignore` first. Then ask Mohanad to create it (question 6).
  - `pnpm-workspace.yaml`: `publicHoistPattern: ["*@medusajs/*"]`. If pnpm asks about a package's build script, add it to `allowBuilds` as `false`, like the two already there.
  - Install the four packages with `pnpm add -D -E`.
  - `integration-tests/jest.config.js`: loads `.env` with Medusa's `loadEnv("development", …)`, then extends `../jest.config.js` as `accuracy/jest.config.js` does, with `setup.js` from Medusa's testing guide and a 120-second timeout.
  - `medusa-config.ts`: `defineConfig` with the admin disabled. No plugin or module yet.
  - `tsconfig.json`: also include `integration-tests` and `medusa-config.ts`.
  - Scripts. They call Jest through `node`, because the guide's `NAME=value jest` form does not work on Windows:

```json
"test:integration": "node --experimental-vm-modules node_modules/jest/bin/jest.js --config integration-tests/jest.config.js --runInBand --forceExit http",
"test:large": "node --expose-gc --experimental-vm-modules node_modules/jest/bin/jest.js --config integration-tests/jest.config.js --runInBand --forceExit large"
```

- [x] **Step 2: Write `createOrders` and the failing tests.** It creates orders in groups of 100 with Medusa's order module (`createOrders`), then sets `created_at` in the test database (design, Call 24). Defaults: quantity 1, price 10, `eur`, `pending`.

| Test | Input | Expected |
|---|---|---|
| each order once, in pages | 5 orders, page size 2 | pages of 2, 2 and 1; 5 different IDs |
| only the range | orders 1 ms before `from`, at `from`, 1 ms before `to`, at `to` | the middle two |
| cancelled while reading | 5 orders, page size 2; after the first page, cancel one of its orders with the order module | 5 different IDs, none skipped |
| edited order | lines A (3 × 10) and B (1 × 10); an order change confirmed through the order module sets A to 1 × 8 and B to quantity 0 | A has quantity 1 and price 8; B is missing or has quantity 0 |
| product and category | a product in two categories; a product deleted after the order; a line without a product | two category IDs; no product; no product |
| nothing private is read | order with email `buyer@example.com`, last name `Hassan`, line title `Red dress` | the pages as JSON contain none of the three |
| oldest order | cancelled 1 January, draft 2 January, pending 3 January; then an empty store | 3 January; `null` |

- [x] **Step 3: Run** `pnpm test:integration read-orders`. Expected: FAIL, `Cannot find module '../../src/check/read-orders'`.
- [x] **Step 4: Implement.** Follow pages by ID, not by `skip`: `id: { $gt: <last ID of the previous page> }`, ordered by `id`, with `take`. The next page never depends on how many rows came before, so nothing is skipped or repeated, and old pages are not read again. Stop at a page shorter than `pageSize`. Cancelled orders and drafts are **not** filtered here (Call 14). Ask Query only for the fields in `OrderRow`. After each page, look up the products not seen before, with their categories, and add them to the lines.
- [x] **Step 5: Verify.** `pnpm test:integration`: 8 tests pass (one more: each product is looked up only once). `pnpm test`: 75 still pass. `pnpm typecheck`: no output.
- [x] **Step 6: Write the reading time test.** The store: 100 categories on 3 levels, 1,000 products, 100,000 orders spread evenly over 13 weeks with 3 lines each, and 300,000 older orders without lines. Create one order through Medusa, then copy its rows inside PostgreSQL, so every column has a real value:

```sql
insert into order_item
select r.* from order_item t, generate_series(300001, 400000) g,
  lateral jsonb_populate_record(t, jsonb_build_object('id', …, 'order_id', …, 'item_id', …)) r
```

  The same for `order`, `order_address` and `order_line_item`. IDs contain `g` padded with zeros, so older orders come first. Run `analyze` afterwards.

  Read all 13 weeks with page sizes 200, 500 and 1,000. For each, print the seconds, the memory in use after `gc()` at 25,000 and at 100,000 orders, and the longest pause of the server (`monitorEventLoopDelay`). The test passes when, for the chosen size:

| Measure | Limit | Why |
|---|---|---|
| Time | under 120 seconds | Design, section 10, point 7 |
| Memory growth from 25,000 to 100,000 orders | under 10 MB | Keeping 75,000 orders in memory would need far more, about 100 MB by estimate |
| All orders read | 100,000 orders, 300,000 lines | The time is of a complete reading |

- [x] **Step 7: Run** `pnpm measure:reading` (plain Node, because Jest makes the reading about twice as slow). Choose the fastest page size; within 10% of each other, the smaller one, because it pauses the server for less time. Make it the default.
- [x] **Step 8: STOP and show Mohanad the numbers.** Under a minute: continue after his yes. Over a minute: do not work around it. Bring him the measurements and the options, because approach A is in doubt.

  Result: 123–133 seconds with the categories read on every line. Mohanad chose to look each product up once and to raise the limit to two minutes. After that: 81 seconds for all 100,000 orders, memory growth −0.7 MB, longest pause 117 ms. Page sizes 200, 500 and 1,000 were within 5% of each other, so 200.

---

### Task 2: Settings and weeks

**Files:**
- Create: `src/check/settings.ts`, `src/check/weeks.ts`
- Test: `src/check/__tests__/settings.unit.spec.ts`, `src/check/__tests__/weeks.unit.spec.ts`

**Interfaces:**
- Produces:

```ts
// settings.ts
export type Settings = { timezone: string; weekStart: string }
export function readSettings(options?: Record<string, unknown>): Settings     // throws Error
// weeks.ts. Dates are texts such as "2026-12-21"
export function dateIn(timezone: string): (moment: Date) => string
export function lastFinishedWeek(now: Date, settings: Settings): string        // its first day
export function weekNumber(date: string, lastWeek: string): number             // 12 for the checked week, 0 for the first; can be outside 0 to 12
export function readingRange(lastWeek: string): { from: Date; to: Date }       // one day wider on each side
```

- [x] **Step 1: Write the failing tests.**

| `readSettings` | Expected |
|---|---|
| nothing; `{}`; `{ timezone: undefined }` | `{ timezone: "UTC", weekStart: "monday" }` |
| `{ timezone: "Africa/Cairo", weekStart: "sunday" }` | the same two values |
| `{ timezone: "Cairo" }` | throws `timezone must be an IANA name such as Africa/Cairo, got "Cairo"` |
| `{ timezone: "" }` | throws the same, `got ""` |
| `{ weekStart: "Monday" }` | throws `weekStart must be one of sunday, monday, tuesday, wednesday, thursday, friday, saturday, got "Monday"` |
| `{ timeZone: "Africa/Cairo" }` | throws `unknown setting "timeZone", expected timezone or weekStart` |

| `lastFinishedWeek`: now | Settings | Local time | Expected |
|---|---|---|---|
| `2026-12-28T09:00Z` | default | Monday 09:00 | `2026-12-21` |
| `2026-12-27T23:59Z` | default | Sunday 23:59 | `2026-12-14` |
| `2026-12-27T22:30Z` | Cairo | Monday 00:30 | `2026-12-21` |
| `2026-12-28T04:00Z` | New York | Sunday 23:00 | `2026-12-14` |
| `2026-12-28T09:00Z` | sunday | Monday 09:00 | `2026-12-20` |
| `2026-04-23T21:59Z` | Cairo, friday | Thursday 23:59 | `2026-04-10` |
| `2026-04-23T22:00Z` | Cairo, friday | Friday 01:00. The clock jumped over midnight | `2026-04-17` |

| Others | Expected |
|---|---|
| `weekNumber`, last week `2026-12-21`: 21, 27, 28 and 20 December; 28 and 27 September | 12, 12, 13, 11; 0, −1 |
| `readingRange("2026-12-21")` | from `2026-09-27T00:00Z` to `2026-12-29T00:00Z` |

- [x] **Step 2: Run** `pnpm test settings weeks`. Expected: FAIL, both modules not found.
- [x] **Step 3: Implement.** `Intl.DateTimeFormat("sv-SE", { timeZone, … })` gives the local date directly; create it once in `dateIn`, not once per order. Week arithmetic then works on dates only. No local midnight is ever turned into a moment, so a clock change cannot move an order to another week. This is why the range is one day wider: `weekNumber` drops the extra orders.
- [x] **Step 4: Verify.** `pnpm test` and `pnpm typecheck` pass.

---

### Task 3: The category path

**Files:**
- Create: `src/check/categories.ts`
- Test: `src/check/__tests__/categories.unit.spec.ts`

**Interfaces:**
- Produces:

```ts
export type Category = { id: string; name: string; rank: number; parent_category_id: string | null }
export const NO_CATEGORY = "no_category"
export function categoryPaths(categories: Category[]): (ids: string[]) => string[]     // top first
```

- [x] **Step 1: Write the failing tests.** The tree, with ranks: clothing (0) › women (0) › shirts (0), dresses (1); clothing › men (1); sale (1).

| The product's categories | Path | Why |
|---|---|---|
| clothing, dresses, sale | clothing, women, dresses | The design's example |
| the same, with sale at 0 and clothing at 1 | sale | The owner's order decides |
| dresses, shirts | clothing, women, shirts | Shirts is ranked first |
| men, dresses | clothing, women, dresses | Compared from the top: women (0) is before men (1) |
| women | clothing, women | Not only lowest categories |
| none; only an ID that does not exist | `no_category` | |
| every row above, IDs reversed | the same paths | |
| two top categories, `b` and `a`, both rank 0 | a | Same rank: the first ID with `<` |

- [x] **Step 2: Run** `pnpm test categories`. Expected: FAIL, module not found.
- [x] **Step 3: Implement** the three steps in the design, section 6. IDs that are not in the tree are ignored.
- [x] **Step 4: Verify.** `pnpm test` and `pnpm typecheck` pass.

---

### Task 4: Counting

**Files:**
- Create: `src/check/count.ts`
- Test: `src/check/__tests__/count.unit.spec.ts`

**Interfaces:**
- Consumes: `OrderRow` (Task 1), `weekNumber` (Task 2), `NO_CATEGORY` (Task 3), `Section` (engine).
- Produces:

```ts
export const UNKNOWN_CHANNEL = "unknown_channel", UNKNOWN_COUNTRY = "unknown_country", ABROAD = "abroad"
export type Counted = {
  weekCount: number
  split: "channel" | "country" | null
  sections: (Section & { money: number[] })[]     // weeks and money both have weekCount values
  currency: string | null                         // null if several, or no orders
}
export function createCounter(options: {
  lastWeek: string
  dateOf: (moment: Date) => string                // from dateIn
  pathOf: (categoryIds: string[]) => string[]     // from categoryPaths
}): { add(orders: OrderRow[]): void; finish(oldestOrder: Date | null): Counted }
```

A **counted order** is inside the 13 weeks, not `canceled`, and not a draft. A **counted line** belongs to one and has a quantity above 0.

- [x] **Step 1: Write the failing tests.**

| Test | Input | Expected |
|---|---|---|
| the design's example | 22 December 18:40, `sc_market`: red dress 2 × 20, blue dress 1 × 30, bag 1 × 50. Another order in `sc_web` | week 12, `sc_market`: dresses path 2 lines, money 70; bags 1 line, money 50 |
| left out | a cancelled order, a draft, a line with quantity 0, orders on 27 September and 28 December | no lines, no sections |
| two pages | the example's orders in one `add`, then in two | the same result |
| no price; no product | `unit_price` null; `product` null | 1 line each, money 0; path `no_category` |
| currencies | all `eur`; one `usd` as well; no orders | `eur`; `null`; `null` |

| Which split | Orders | Expected |
|---|---|---|
| two channels | `sc_web`, `sc_market`, one without | `channel`: the two IDs and `unknown_channel` |
| one channel | `eg` 3 orders, `sa` 1, no address 1, no channel 1 (`eg`) | `country`: `eg`, `abroad`, `unknown_country` |
| most orders, not lines | `eg` 1 order of 5 lines; `sa` 2 orders of 1 line | `sa` and `abroad` |
| a tie | `eg` 2, `de` 2 | `de` and `abroad` |
| one country | `eg` 3, no address 1 | `null`; every side is `null` |
| no channel at all | `eg` 2, `sa` 1 | `country`: `eg` and `abroad` |
| written differently | `EG` 2, `eg` 1, empty text 1, `egypt` 1 | `eg`, `abroad` (`egypt`), `unknown_country` (the empty one) |
| only the 13 weeks count | `sc_old` before the first week, `sc_web` inside | not a channel split |

| How many weeks: oldest order in | `weekCount` |
|---|---|
| none; week 12; week 13 | 0 |
| week 10 | 2, and each `weeks` holds only weeks 11 and 12 |
| week 0 | 12 |
| the week before week 0; a year before | 13 |
| a year before, and no orders in the 13 weeks | 13, no sections, currency `null` |

- [x] **Step 2: Run** `pnpm test count`. Expected: FAIL, module not found.
- [x] **Step 3: Implement.** The split is only known at the end, so `add` keeps lines and money for each path, channel and country, and `finish` joins them. Memory then depends on the number of these combinations, not on orders. Countries are compared in lower case.
- [x] **Step 4: Verify.** `pnpm test` and `pnpm typecheck` pass.

---

### Task 5: The table and the module

**Files:**
- Create: `src/modules/weekly-check/index.ts`, `service.ts`, `models/weekly-check.ts`, `loaders/check-settings.ts`, `migrations/` (generated)
- Modify: `medusa-config.ts` (adds the module, as `./src/modules/weekly-check`)
- Test: `integration-tests/http/table.spec.ts`

**Interfaces:**
- Consumes: `readSettings`, `Settings` (Task 2).
- Produces:

```ts
export const WEEKLY_CHECK_MODULE = "weekly_check"
export type NewWeeklyCheck = {
  week_start: string
  status: "finding" | "whole_store" | "none" | "not_enough_data"
  section: { path: string[] | null; side: string | null } | null
  usual_count: number | null; week_count: number | null; store_change_pct: number | null
  usual_money: number | null; week_money: number | null; currency: string | null
  history: number[]
  sections: { category: string; usual: number; current: number }[] | null
  engine_version: string
}
class WeeklyCheckService extends MedusaService({ WeeklyCheck }) {
  readonly settings: Settings
  hasWeek(week: string): Promise<boolean>
  saveOnce(row: NewWeeklyCheck): Promise<void>      // a second row for the same week is ignored
}
```

Column types: `week_start` is `text` and unique, because it is a calendar date and not a moment. `status` is an enum. `usual_count` and `store_change_pct` are `float`, `week_count` is `number`, money is `bigNumber`. `section`, `sections` and `history` are `json`. Only the columns that can be `null` above are nullable.

- [x] **Step 1: Write the failing tests.**

| Test | Input | Expected |
|---|---|---|
| a row comes back the same | the row of Task 6, with `usual_money` 80000.55 and `store_change_pct` −18.5 | the same values; `week_start` is the text `2026-12-21` |
| the first row stays | `saveOnce` with `usual_count` 90, then the same week with 1 | one row, 90, no error |
| two at the same moment | both with `Promise.all` | one row, no error |
| other errors are not hidden | `status: "wrong"` | rejects, no row |
| `hasWeek` | before and after saving | `false`, `true` |

- [x] **Step 2: Run** `pnpm test:integration table`. Expected: FAIL, the module does not exist.
- [x] **Step 3: Implement**, then generate the migration with `npx medusa plugin:db:generate`. Read it: one table, one unique index on `week_start`, nothing else. The loader only calls `readSettings`. `saveOnce` tries the insert; if it fails, it looks for the week's row and throws the error again only when there is none. This needs no matching of error texts.
- [x] **Step 4: Verify.** `pnpm test:integration`, `pnpm test` and `pnpm typecheck` pass.
- [x] **Step 5: Prove that a wrong setting stops the start.** For a moment, set `timezone: "Cairo"` in `medusa-config.ts` and run `pnpm test:integration table`. Expected: Medusa does not start, and the error contains `timezone must be an IANA name`. Take it out again.

---

### Task 6: The job

**Files:**
- Create: `src/check/to-row.ts`, `src/check/run-check.ts`, `src/jobs/weekly-check.ts`
- Test: `src/check/__tests__/to-row.unit.spec.ts`, `integration-tests/http/job.spec.ts`

**Interfaces:**
- Consumes: everything above, and `checkWeek` from the engine.
- Produces:

```ts
export function toRow(result: EngineResult, counted: Counted, nameOf: { category(id: string): string; channel(id: string): string }): NewWeeklyCheck
export async function runCheck(container: MedusaContainer, now: Date): Promise<void>
// src/jobs/weekly-check.ts: the default export calls runCheck(container, new Date())
export const config = { name: "weekly-check", schedule: "0 * * * *" }
```

- [x] **Step 1: Write the failing unit tests for `toRow`.** Money, weeks 0 to 11 then week 12: Clothing › Dresses 1,000 then 500; Clothing › Shirts 400 then 400; Home 3,000 then 3,000. Currency `eur`.

| Result from the engine | Row |
|---|---|
| `finding`, Clothing, no side | `section` { Clothing; `null` }; money 1,400 and 900: everything below Clothing |
| `finding`, only a side | `path` is `null`; money of that side in all categories |
| `whole_store`, two categories | `sections` with their names and counts; `section` `null`; money 4,400 and 3,900 |
| `none` | `section` and `sections` `null`; numbers of the store |
| `not_enough_data`, 2 weeks (40, 50) | `history` [40, 50]; `week_count` 50; `usual_count`, `usual_money` and `store_change_pct` `null` |
| `not_enough_data`, 0 weeks | `history` []; every count and money `null` |
| `not_enough_data`, 13 weeks, usual 99.75 | `usual_count` 99.75, not rounded; `store_change_pct` `null` |
| no orders in 13 weeks | 13 zeros, `usual_count` 0; money and currency `null` |
| currency `null` | both money values `null` |

  Names: `no_category` → "No category"; `unknown_channel` → "Unknown channel"; `abroad` → "Abroad"; `unknown_country` → "Unknown country"; `eg` → "Egypt"; `egypt` → "egypt", without an error.

- [x] **Step 2: Write the failing tests for `runCheck`.** The store is Example 3a from the engine's plan, 500 lines a week in 13 weeks, `now` = `2026-12-28T09:00Z`. One order for each week and channel; each line is 2 × 10. In the last week, no dresses are sold in Market. One more order on 22 September makes the history 13 weeks long.

| Usual week | Web | Market |
|---|---|---|
| Clothing › Dresses | 60 | 90 → 0 |
| Clothing › Shirts | 30 | 20 |
| Home | 210 | 90 |

  The row, by hand: `finding`; Clothing, Dresses; Market; counts 90 and 0; store 500 → 410 = −18%; money 90 × 20 = 1,800 and 0; `eur`; history `12 × 90, 0`; `sections` `null`; version `1`.

| Test | How | Expected |
|---|---|---|
| saves the week | run once | exactly the row above |
| runs once a week | run again, with a Query that throws when used | no error, and the row is unchanged |
| two at the same time | `Promise.all` of two runs | one correct row, no error |
| stops halfway | Query fails when orders are read; then a normal run | first: an error and no row; then: one correct row |
| a safe error | that failure's text is `buyer@example.com order_123` | the error names the week and `Error`, and contains neither of the two |
| Medusa runs the job | empty store; run `job-weekly-check` through the workflow engine | one row: `not_enough_data`, `history` [] |

- [x] **Step 3: Run** `pnpm test to-row` and `pnpm test:integration job`. Expected: FAIL, modules not found.
- [x] **Step 4: Implement `runCheck`** in the design's order (section 7): the week; stop if `hasWeek`; read the categories and the oldest order's date; count the pages; `checkWeek`; `toRow`; `saveOnce`.
  - Categories and channels are few, so each is read in one request. Channels are read only when the result names one, with `withDeleted`, so a deleted channel keeps its name.
  - Country names come from `Intl.DisplayNames` in English, only for codes of two letters. Any other text is shown as it is.
  - Any error becomes `The weekly check for <week> failed: <error name> <database code>`, followed by the `at …` lines of its stack. The original text is never passed on. Medusa logs the new error, so the job does not log it again.
- [x] **Step 5: Verify.** `pnpm test:integration`, `pnpm test` and `pnpm typecheck` pass.

---

### Task 7: The route

**Files:**
- Create: `src/api/admin/weekly-check/route.ts`
- Test: `integration-tests/http/route.spec.ts`

**Interfaces:**
- Consumes: the `weekly_check` table through Query.
- Produces: `GET /admin/weekly-check` → `{ weekly_check: row | null }`, with exactly the columns in the design, section 8. The page (step 4) uses this.

- [x] **Step 1: Write the failing tests.** The test admin is created with Medusa's user and auth modules, and the token with `generateJwtToken` from `@medusajs/framework/utils`. The guide uses the `jsonwebtoken` package; that would be a new dependency.

| Test | Expected |
|---|---|
| without a login | status 401 |
| no rows | `{ weekly_check: null }` |
| one row | the 14 columns of the design, and no others |
| `week_start` 2026-12-21 checked first, 2026-12-20 checked last | the second: the newest check, not the latest week |

- [x] **Step 2: Run** `pnpm test:integration route`. Expected: FAIL with status 404.
- [x] **Step 3: Implement.** One Query, ordered by `created_at` descending, `take: 1`. No calculation.
- [x] **Step 4: Verify.** `pnpm test:integration`, `pnpm test` and `pnpm typecheck` pass.

---

### Task 8: The real store inside Medusa, and Medusa 2.18.0

**Files:**
- Create: `accuracy/groups.ts`, `integration-tests/large/real-store.spec.ts`
- Modify: `accuracy/real-store.spec.ts` (only moves `GROUPS`, `groupOf`, `sideOf`, `weekOf` and `dayOf` into `groups.ts`)

**Interfaces:**
- Consumes: `readSales`, `cleanSales`, the moved functions, `createOrders`, `runCheck`, `checkWeek`.

- [x] **Step 1: Move the functions**, then run `pnpm test:accuracy real-store`. Expected: the same tests pass with the same counts.
- [x] **Step 2: Write the test.** The checked week is 6 September 2010, so the window starts on 14 June 2010: 4,287 orders with 97,083 lines. Each product group is a category with one product. UK orders ship to `gb` and all others to `de`, because the test in `Real_Store_Test.md` knows only UK and abroad. One channel. Original dates, read as UTC. One extra order on 13 June 2010. Skipped with a message when the sales file is missing, like the accuracy test.

| Case | Expected |
|---|---|
| normal week | `none`. Counts, history and store change equal `checkWeek` on the same sales without Medusa |
| delete the row, set the quantity of the kitchen lines from the UK in the last week to 0, run again | `finding`: kitchen, United Kingdom, usual 1,902.25, now 0. The numbers equal `checkWeek` with the same drop |

- [x] **Step 3: Run** `pnpm test:large real-store`. If a number differs from the engine alone, stop and explain why before changing anything.
- [x] **Step 4: Run on the oldest version we promise.** Copy `package.json` and `pnpm-lock.yaml` to the scratch folder, install the four packages at 2.18.0, and run `pnpm test:integration` and `pnpm test:large real-store`. Then put both files back and run `pnpm install`. If a test fails on 2.18.0, stop and show Mohanad: fix it, or raise the minimum version. That is his decision.

---

## When all tasks are done

1. Run at the same time: `pnpm test`, `pnpm typecheck`, `pnpm test:accuracy` and `pnpm test:integration`. Then `pnpm test:large` and `pnpm measure:reading`, each alone, so the others do not disturb the time. Show Mohanad the output and the reading time.
2. A reviewer that did not write the code checks it against this plan, sections 6 to 8 of the spec, and `CLAUDE.md`.
3. Stop. The page (step 4) gets its own plan. Installing in a new Medusa project (section 10, point 6) is tested in step 5, with the package.

## Changes made while building

- **Reading:** each product is looked up once instead of on every line, and the limit is two minutes. Decided by Mohanad on 28 December 2026.
- **Reading time on Medusa 2.18.0:** 128.7 seconds, measured alone. On 2.25.5: 75.2 seconds. Mohanad accepted that 2.18.0 is over the limit. The README gives both times.
- **Exchanges:** Medusa adds the replacement items to the original order, so they count in its week. Mohanad decided on a warning in the README.
- **Unknown settings:** an unknown name stops the start only if its value is a text. Medusa adds an option of its own, `database`, to every module, and rejecting it would stop every store.
- **Large test stores** are copied inside PostgreSQL (`copyOrders`), because Medusa needs about 2 ms to create each line.
- **The migration** was made with Medusa's own generator, started from a small script. The `medusa` command needs `ts-node`, which is not an approved package.
- **Medusa 2.18.0** was tested in a separate copy, so the project's packages were not swapped.
- **From the review:** two categories that are each other's parent made the check loop forever. Fixed, with a test.
