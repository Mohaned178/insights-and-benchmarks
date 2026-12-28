# Medusa plugin, first version: design

Status: **approved by Mohanad on 28 December 2026.**

This document replaces `docs/Medusa_Plugin_Design.pdf`. It builds on `docs/PROJECT_BRIEF.md` and changes some of its lines; those are listed in section 13.

How to read the marks:

- **[Decided]** Mohanad decided or approved it.
- **[Call 1]** to **[Call 25]** Claude filled it in. Mohanad accepted all of them on 28 December 2026.

## 1. Intent

A free Medusa plugin that checks a store's sales once a week and tells the owner which part of the store fell, and by how much. It says where, never why. When nothing is clear, it says so.

Two reasons to build it:

1. A finished, tested system that Mohanad can explain in his CV.
2. Real stores using it. This shapes the design (easy to install, a result on the first day, no data leaves the store), but finding users never blocks the work.

**Goals**

- Installing takes one package, one config entry and one migration command.
- A store with old orders sees a result within an hour of starting. **[Decided]**
- The section named is the right one, at the right level.

**Not in this version:** causes, emails, comparison with other stores, growth, a settings screen, subtracting returns, a card on the orders page.

**It would be a failure if** it slowed the store down, often named the wrong section, or needed a developer after installation.

## 2. Constraints

- Medusa 2.18 or newer, PostgreSQL, TypeScript (strict), Node.js, pnpm, Jest for every test. **[Decided]**
- The engine has no dependencies and no access to Medusa, a database, the network, the clock, environment variables or randomness.
- No outside requests and no telemetry.
- Never save or log customer names, emails, order numbers or product names. Category, channel and country names may be saved.
- No cache, queue, event system or retry logic. The hourly job is the retry.
- Costs nothing to build or run.

## 3. Approaches

**How the numbers are collected**

| Way | Good | Bad | Decision |
|---|---|---|---|
| A. Read orders when checking | Simple, no second copy, works on old orders at once | Heavy reading once a week in a very large store | **Chosen [Decided]** |
| B. Record every order as it happens | Fast at any size | Must copy old orders and follow every cancellation; one missed event makes the numbers wrong | Later, if a large store needs it |
| C. A separate program outside Medusa | Could serve other platforms | The owner must run another server and manage a key | No |

**Which section is named when several pass**

How often the exact section was named, as a share of all cases, on simulated stores (described in section 10):

| Way | Top category stops | Middle category stops | Lowest category stops | Lowest category stops in one channel |
|---|---|---|---|---|
| Every level, always the most specific | 4% | 14% | 31% | 97% |
| Two levels, 80% rule | 88% | 23% | 78% | 86% |
| Every level, 80% rule | 85% | 80% | 78% | 85% |

The last is **chosen [Decided]**. The 80% rule is step 11 of section 5. It changes only the name, never the number of alerts.

**What is left, and why it stays.** When the name is not exact, it is mostly "Dresses from Webshop" although Dresses fell in every channel. This happens when one channel holds about 80% or more of that category. Other limits were tried and none is better overall:

| Limit | Top | Middle | Lowest | Lowest in one channel |
|---|---|---|---|---|
| 90% | 98% | 88% | 80% | 62% |
| **80%** | 85% | 80% | 78% | 85% |
| 70% | 58% | 57% | 67% | 93% |

Fixing it needs an extra rule, so it stays as it is. **[Decided: keep it simple]**

## 4. The parts

```
orders in Medusa ──► hourly job ──► engine ──► weekly_check (one row a week) ──► route ──► page
                     reads, counts   decides                                       reads only
```

| Part | Job | Must not |
|---|---|---|
| `src/engine` | Weekly counts in, one result out | Import Medusa, use a dependency, clock or database |
| Hourly job | Find the week, read orders, count lines, call the engine, save one row | Decide anything the engine decides |
| `weekly_check` table | One row per week | Hold customer, order or product details |
| `GET /admin/weekly-check` | Return the newest row | Calculate |
| "Weekly check" page | Show that row | Start a calculation |

## 5. The engine

### Input

```ts
{
  week: "2026-12-21",              // first day of the week being checked, only passed through
  weekCount: 13,                   // how many weeks the store has, 0 to 13
  sections: [
    { path: ["c1", "c2", "c4"], side: "s1", weeks: [198, 205, /* ... */ 10] },
    // one entry for each combination that had at least one line
  ]
}
```

- `path` is the product's category and everything above it, top first: Clothing, Women, Dresses. A product placed directly in Women has the path Clothing, Women. A store with one level has paths of one.
- `path` and `side` hold keys, not names. The plugin passes Medusa IDs, because two categories may share a name (Shoes under Men, Shoes under Women). The plugin turns them back into names afterwards. **[Call 1]**
- `side` is `null` in every section when the second split is dropped (section 6).
- `weekCount` is separate because a store without any orders in the period sends no sections. A new store then gets "collecting history", and an old, quiet one gets "too few sales". **[Call 2]**
- `weeks` holds counts, oldest first. The last one is the week being checked. Its length is always `weekCount`. Real counts are whole, but fractions are accepted, because the real store test reduces a week without rounding. **[Call 3]**

**Bad input throws an error that names the problem:** `weekCount` outside 0 to 13; a `weeks` list of another length; a negative number, or a value that is not a finite number; an empty path; the same path and side twice. Nothing else is checked, because our own code builds this input. **[Decided]**

### Output

Exactly one of four results:

| Status | Carries |
|---|---|
| `finding` | The section (its category path, or `null` when it is only a side; its side, or `null`), its 13 weekly counts, its usual and current count, the store's change in percent |
| `whole_store` | The store's 13 weekly counts, usual, current and change, and the usual and current count of every top-level category **[Call 6]** |
| `none` | The store's 13 weekly counts, usual, current and change |
| `not_enough_data` | The store's weekly counts (0 to 13 of them), and its usual count, or `null` with fewer than 13 weeks |

Every result also carries `week`, as it was given, and the engine's version.

### Steps

Weeks are numbered 0 to 12; week 12 is the one being checked. "Usual" always means the average of the previous 4 weeks.

1. **Enough data? [Decided]** Fewer than 13 weeks, or a usual week (average of weeks 8 to 11) under 100 lines for the whole store: return `not_enough_data`.
2. **Candidates [Decided].** Every category at every level, each side, and every category with each side.
   - A category always includes everything below it, so its name means all of it.
   - With no second split there are only categories.
3. **Which candidates can be judged [Decided].** Nine comparisons are made: weeks 4 to 12, each against its previous 4 weeks. A candidate is judged only if its own average and the average of the rest of the store are above zero in all nine. Others are left out of every later step, including `pool`, but still count in the store total.
   - A new section can't be reported for about its first nine weeks.
   - A candidate that is the whole store has no "rest", so it is never judged. A store with everything under one top category is still checked one level down.
4. For each judged candidate and each of the nine weeks:
   - `change` = the week against its usual week, in percent
   - `gap` = `change` of the candidate − `change` of the rest of the store
5. `MAD` = 1.4826 × the median distance of the 8 earlier gaps (weeks 4 to 11) from their median.
6. `share` = the candidate's usual week ÷ the store's usual week, at week 12.
7. `pool` = the median of `MAD × √share` over all judged candidates, including those above 60% of the store. **[Call 4]**
8. `noise` = the largest of `MAD`, `pool ÷ √share`, and 1.
9. `impact` = `gap` at week 12 × `share`.
10. **A candidate passes** only if all of these hold: `gap ÷ noise ≤ −4`, `impact ≤ −8`, its own `change` is below zero, and `share` is at most 0.60. **[Decided]**
11. **Choose one [Decided].** Keep the candidates whose impact is at least 80% of the largest. Take the most specific. If several remain, take the largest impact, then the first in alphabetical order of their keys.
    - Specific is counted in points: one for each category level, and one for a side. Clothing is 1, Women 2, Dresses 3, Dresses from Webshop 4, Webshop alone 1. **[Call 5]**
12. If none passed and the store fell by 20% or more: `whole_store`. Otherwise: `none`.

The median of an even number of values is the average of the two in the middle.

### Example of step 11

A store sells 500 lines in a usual week: Dresses 100 and Shirts 100, both in Clothing, and 300 of everything else.

| What happened | Candidate | Gap | Share | Impact | Named |
|---|---|---|---|---|---|
| All of Clothing stops | Clothing | −100 | 0.4 | −40 | **Clothing** |
| | Dresses | −75 | 0.2 | −15 (under 80% of 40) | |
| Only Dresses stops | Clothing | −50 | 0.4 | −20 | |
| | Dresses | −100 | 0.2 | −20 | **Dresses**, the more specific |

### Must always hold, each with a test

- The same input gives the same result.
- The order of the sections does not matter.
- Multiplying every number by 10 does not change which section is reported, for a store that already has the minimum of 100 lines. **[Decided]**
- Only a section whose own count fell is reported, and never one above 60% of the store.
- Bad input throws. Little data does not: it returns `not_enough_data`.

### A limit the README must state

A section under about 8% of the store can't be reported even if its sales stop, unless the rest of the store grew. This follows from `impact ≤ −8`.

## 6. From orders to numbers

| What | Where it is in Medusa | Rule |
|---|---|---|
| Week | `created_at` of the order | In the store's time zone. The week starts on Monday unless set otherwise |
| First split | The product's categories today | A category path, see below. None: "No category" |
| Second split | `sales_channel_id` of the order | If only one channel has orders in the 13 weeks: the country, see below |
| Count | Order lines | 3 shirts of one kind in one order count as 1. A line with quantity 0 (removed by an edit) does not count **[Call 7]** |
| Money | `unit_price × quantity` | Before discounts **[Call 8]**. Shown only, never used to decide. Left empty if the counted orders use more than one currency |
| Left out | Cancelled orders, draft orders | Returns are not subtracted. Items sent in an exchange count in the original order's week, because Medusa adds them to that order |

**Order date [Decided].** Medusa has no "placed" date, only `created_at`. A draft order turned into an order keeps the draft's date. Imported orders may carry the day they were imported, and then the numbers are wrong. The README warns about this.

**Choosing the category path [Decided]**

1. Take the product's categories. Drop any that has another of the product's categories below it.
2. If several remain, take the one highest in the owner's order. Medusa ranks a category among its siblings, so compare from the top of the tree down. **[Call 9]**
3. The path is that category and everything above it. So each line counts in one branch only.

Example: a product in Clothing, Clothing › Women › Dresses, and Sale. Clothing is dropped because Dresses is below it. If the owner lists Clothing before Sale, the path is Clothing, Women, Dresses.

Because categories are read today, a renamed or moved category applies to old orders as well. Lines whose product was deleted, or that never had a product, count under "No category". "No category" is a section like any other, and can be reported. **[Call 10]**

**Second split [Decided]**

- Two or more channels with orders in the 13 weeks: split by channel.
- One channel: split by the shipping country. The country with most orders in the 13 weeks is one side and all others are "Abroad". If two countries have the same number of orders, the first in alphabetical order of their country codes is taken **[Decided]**. An order without a shipping country counts as "Unknown country". **[Call 11]**
- One channel and one country: no second split.
- An order without a channel counts as "Unknown channel" when the split is by channel. Unknown channels and countries are not counted when choosing between these three. **[Call 12]**

**Example**

```
Order placed Tue 22 Dec, 18:40, channel: Marketplace
  2 × Red dress      Clothing › Women › Dresses
  1 × Blue dress     Clothing › Women › Dresses
  1 × Leather bag    Bags

becomes
  Clothing › Women › Dresses, Marketplace    2 lines
  Bags, Marketplace                          1 line
```

**How many weeks the store has.** The week of the store's oldest counted order may be incomplete, so counting starts with the week after it. The engine receives as many weeks as exist, at most 13. **[Call 13]**

**Reading**

- Orders are read in pages, and each page is added to the counts and then released.
- A page must not skip or repeat an order if one is cancelled while reading. So cancelled orders are left out in our code, not in the page's filter. **[Call 14]**
- Medusa has no database index on an order's date. Reading time in a large store must be measured, see section 10.

## 7. The hourly job

Every hour, at minute 0. **[Decided]**

1. Find the last finished week, using `timezone` and `weekStart`.
2. If that week has a row, stop. This is one small read, and it is what happens almost every hour.
3. Read the 13 weeks and count.
4. Run the engine.
5. Save one row.

- **Fails:** nothing is saved, the error is logged without order or customer details, and the next hour tries again. A store where reading always fails would repeat the work every hour; accepted, because there is no retry logic to maintain. **[Call 15]**
- **Runs twice at once:** both reach the same result. The database allows one row per week, and the second insert is ignored, not an error.
- **Stops halfway:** the row is written in one insert at the end, so there is either a complete row or none.
- **Older weeks:** only the last finished week is checked. Weeks missed while the server was off are not filled in. **[Call 16]**

An existing row is never changed, even if an order is cancelled later or a setting changes. So the README tells the developer to set `timezone` and import old orders before the first start. Otherwise the first result stays until the next week ends. **[Call 17]**

## 8. What is saved and shown

### `weekly_check`

| Column | Example | Notes |
|---|---|---|
| `id` | | |
| `week_start` | 2026-12-21 | Unique. A calendar date in the store's time zone, not a moment |
| `status` | `finding` | One of the four |
| `section` | Clothing, Women, Dresses; Marketplace | The path and side as names, at the time of the check. Empty unless `finding` |
| `usual_count`, `week_count` | 200, 10 | Of the section for `finding`, otherwise of the store |
| `store_change_pct` | −18.5 | |
| `usual_money`, `week_money` | 80,000, 4,000 | Same scope as the counts |
| `currency` | EGP | Empty if several; then the money is empty too |
| `history` | 13 numbers | Same scope as the counts. For `not_enough_data`: the weeks that exist |
| `sections` | | Only for `whole_store`: each top-level category with its usual and current count |
| `engine_version` | | |
| `created_at` | | When it was checked |

### Settings, both optional

| Name | Default | Meaning |
|---|---|---|
| `timezone` | `UTC` | An IANA name, such as `Africa/Cairo` |
| `weekStart` | `monday` | Any day of the week |

A wrong value stops Medusa at start with an error that names the setting, so the developer sees it while installing. **[Call 19]**

### The route

`GET /admin/weekly-check` returns `{ weekly_check: <newest row> }`, or `{ weekly_check: null }` if there is none. "Newest" means checked last, by `created_at`, so it stays right after `weekStart` changes. **[Call 18]** Medusa's admin login protects it.

### The page

One item, "Weekly check", in the admin menu. **[Decided]** The page shows the newest row only.

```
┌──────────────────────────────────────────────────────────┐
│ Weekly check                          Week of 21 Dec 2026│
│                                                          │
│ Dresses from Marketplace fell 95%                        │
│ In Clothing › Women. 10 lines this week, usually 200.    │
│                                                          │
│ ▇ ▇ ▆ ▇ █ ▇ ▆ ▇ ▇ █ ▇ ▇ ▁                                │
│ 13 weeks                                                 │
│                                                          │
│ Value       4,000 EGP this week, usually 80,000 EGP      │
│ Whole store 18.5% below its usual week                   │
│                                                          │
│ Start by looking at Dresses in Marketplace.              │
│ This shows where sales fell, not why.                    │
└──────────────────────────────────────────────────────────┘
```

| State | The owner sees |
|---|---|
| No row yet **[Decided]** | "Not checked yet. The first check runs within an hour." |
| `finding` | As above |
| `whole_store` | "The whole store was quieter: 24% below its usual week", then each top-level category with its usual and current count. No section is blamed |
| `none` | "No clear drop this week. Small drops can be missed." |
| `not_enough_data`, fewer than 13 weeks | "Collecting history: 7 of 12 weeks." The number is the weeks that exist without the one being checked, and never below 0 |
| `not_enough_data`, too few sales | "Too few sales to check: about 60 lines in a usual week. At least 100 are needed." |
| Newest row older than 9 days | The last result, and above it "Last checked on 28 Dec 2026. The check has not run since then." The date is the day of the check |
| While loading | "Loading…" |
| The request fails | "The result could not be loaded. Reload the page to try again." |

The exact wording above, English only, and a small chart drawn in the page itself without a chart package: **[Call 20]**

Details of the page **[Decided]**:

- **The percentage in the title** is not saved. The page works it out from `usual_count` and `week_count`, with the engine's own formula. It is shown as at least 0.1% and at most 99.9%, unless nothing was sold.
- **Whole store:** "18.5% below its usual week", "3.2% above its usual week" or "the same as its usual week". Here too, "100% below" only if nothing was sold.
- **The chart** is only shown for `finding`.
- **The table of `whole_store`** shows every top-level category, the largest usual count first.
- **Some saved names do not fit a sentence.** The row keeps them, and the page writes:

| Saved | In the title | After "Start by looking at" |
|---|---|---|
| Only a side, no category | Sales | sales |
| "No category" | Products without a category | products without a category |
| "Abroad" | from abroad | abroad |
| "Unknown channel" | from an unknown channel | in an unknown channel |
| "Unknown country" | from an unknown country | in an unknown country |

## 9. Installing

The order matters: the migration only sees plugins that are already in the config. **[Decided]**

```
1. npm install medusa-plugin-weekly-check
2. in medusa-config.ts:  plugins: [{ resolve: "medusa-plugin-weekly-check" }]
3. npx medusa db:migrate
4. start Medusa
```

`medusa-plugin-weekly-check` is the final name, and the licence is MIT. **[Decided]** The name was free on npm on 28 December 2026. The npm keywords are `medusa-v2`, `medusa-plugin-integration` and `medusa-plugin-analytics`. **[Call 21]** Medusa says only third-party integrations are listed, so listing is likely, not certain.

**What the package contains.** Only the compiled plugin, `.medusa/server/src` without its tests, plus `package.json`, the README and the licence. Medusa's build also compiles the tests, the accuracy scripts and `medusa-config.ts`; the `files` list in `package.json` keeps them out.

**What it expects from the store.** `@medusajs/framework` 2.18 or newer. The page also uses Medusa's `admin-sdk`, `js-sdk` and `ui` packages and React. `admin-sdk` is in the `package.json` of Medusa's own template, and the others come with its dashboard. So they are declared as optional: npm then never adds a second React. The plugin installs no package of its own.

Medusa starts a plugin's jobs without extra setup, but only in a server whose worker mode is `shared` (the default) or `worker`.

**The README must include**

- The installation steps, in this order, with `timezone` and old orders set before the first start.
- That it suits stores with about 300 lines a week or more, and does not run under 100.
- The 8% limit, and that a section can be named with its main channel although it fell in all of them.
- The warning about the dates of imported orders.
- The warning about exchanges: in a category where about a fifth of the lines are exchanged later, old weeks grow and the newest week can look like a drop. **[Decided]**
- That it says where and never why, and that nothing leaves the store.
- A picture of the page with an invented store, marked as an example. The accuracy measured on the real store, as counts and percentages, with credit to *Online Retail II* (its license, CC BY 4.0, asks for it). **[Call 22]**

## 10. How we know it is finished

1. The engine passes examples calculated by hand and checked by Mohanad, and a test for each rule in section 5.

2. **The real store test** in `docs/Real_Store_Test.md` passes: at least 90% of stopped sections found, and at most 1 alert in the 75 weeks. **[Decided]** The engine should also give the same counts as that file:

   | Test | Cases | Found | Exact |
   |---|---|---|---|
   | No drop added | 75 weeks | 1 alert | |
   | Section stops | 319 | 311 | 311 |
   | Section falls 80% | 319 | 296 | 293 |
   | Section falls 50% | 319 | 194 | 188 |
   | A whole group stops | 351 | 337 | 6 |

   - If a count differs, explain why before changing anything. **[Decided]**
   - The formula in section 5 was checked against this table on 28 December with a throwaway script, and every count was the same.
   - The last row is a known limit: the UK is about 92% of the order lines, so a whole group is named as "group in UK".

3. **The simulated store test.** The real store has no category tree, so levels can only be tested on simulated stores. **[Call 23]**
   - Each store: 3 to 5 top categories, 1 to 3 middle ones in each, 1 to 3 lowest ones in each of those, with random sizes; two channels, the larger with 50% to 90% of the lines; 1,000 lines a week; weekly variation of about 10% for the store and 6% for each section, plus the chance variation of counting (Poisson). The random seed is fixed.
   - One category between 10% and 60% of the store stops in the last week.
   - "Found" and "exact name" are both a share of **all** cases, not only of the cases found. 600 cases for each row, 2,500 for the last one.

   | What stops | Exact name, at least | Exact name, measured on 28 December | Found, measured on 28 December |
   |---|---|---|---|
   | A top category | 80% | 84% (505) | 99.8% (599) |
   | A middle category | 75% | 80% (478) | 99.8% (599) |
   | A lowest category | 70% | 81% (488) | 99.5% (597) |
   | A lowest category in one channel | 75% | 85% (507) | 99.2% (595) |
   | Nothing | | | alerts: 0.4% (11 of 2,500), at most 1% allowed |

4. Running the check twice, at the same time, or stopping it halfway leaves one correct row.

5. The real store's orders, loaded into Medusa with their original dates, give the same answer as the engine alone, for one normal week and one week with an added drop. **[Decided: keep the dates]** Medusa's documented way to create an order has no date field, so the test loader sets the date itself in the test database. **[Call 24]**

6. A new Medusa project shows the page right after installing, and a result within an hour.

7. With 100,000 orders in 13 weeks, reading takes under two minutes and memory does not grow with the number of orders. (It was one minute. Mohanad raised it on 28 December 2026, after the first measurement, so that reading only uses Medusa's public API. Measured on the final code: 75 seconds on Medusa 2.25.5 and 129 on 2.18.0. Mohanad accepted the second.) Both times go in the README. This is measured first in build step 3, because a bad result puts approach A in doubt; then stop and ask Mohanad. **[Call 25]**

If a change makes point 2 worse, stop and report it.

## 11. Build order

1. Engine and its tests
2. Run it on the real store and on simulated stores. If it fails there, stop and report before changing the engine
3. Hourly job, table and route inside Medusa, starting with the reading time
4. The page
5. Package and README

No step starts before the one above it is finished.

## 12. Left to the builder

- File names and structure inside `src`, following Medusa's own layout.
- The page size, and how pages are followed.
- How week boundaries are calculated with daylight saving, without a new dependency.
- How the sales file is read for the test, following `docs/Real_Store_Test.md`. The code for it is not part of the published package, and the file and its rows stay out of git.
- The look of the page, using Medusa's own components.

Not left to the builder: a new dependency, setting, table, route or page. Ask first. The Jest packages that Medusa's testing guide lists are part of this design.

## 13. Lines this changes in other files

These changes were made on 28 December 2026. The PDF itself is unchanged.

| File | Now says | Should say |
|---|---|---|
| `CLAUDE.md`, Stack | Vitest | Jest |
| `CLAUDE.md`, Parts and Plugin rules | Daily job | Hourly job |
| `CLAUDE.md`, Engine rules | ×10 never changes the section | Only for stores with the minimum of 100 lines |
| `CLAUDE.md`, Read first | Points to the PDF | Points to this document |
| `CLAUDE.md`, Data and git | Never commit anything made from the file's rows | Never commit rows. Totals and percentages, such as those in `Real_Store_Test.md` and here, are allowed |
| `PROJECT_BRIEF.md`, section 1 | A store with old orders sees a result on the first day | Within an hour |
| `PROJECT_BRIEF.md`, section 2 | Wakes daily | Wakes hourly |
| `PROJECT_BRIEF.md`, section 2 | First category; country if there is one channel | Every category level; no second split with one channel and one country |
| `PROJECT_BRIEF.md`, section 4 | Input, steps 1 and 10, ×10 rule, zero average | As in section 5 here |
| `PROJECT_BRIEF.md`, sections 7 and 9 | Point to the PDF | Point to this document |
| `Real_Store_Test.md`, step 5 | Remove one sale with the same customer, code and opposite quantity | Remove the earliest one. This gives the totals in its own table; removing the latest one does not |
| `Medusa_Plugin_Design.pdf` | The first version | Replaced |
