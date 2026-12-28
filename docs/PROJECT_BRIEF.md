# Insights + Benchmarks: project brief

Last updated: 28 December 2026. Status: all five steps of the design's build order are finished. Version 0.1.0 is ready to publish on npm.

Read this file first. It replaces the chat history. When it disagrees with another file in `docs/`, this file wins.

## Goal

1. **First:** a finished, working and well-tested system that Mohanad, a backend developer, can explain in his CV.
2. **Also wanted:** real people using it. This shapes the first version, but finding users never blocks the work.

For the first version, the second goal means:

- Installing it takes one package, one config entry and one migration command.
- A store with old orders sees a result within an hour.
- The README shows a picture of the page with an invented store, marked as an example, and the accuracy measured on the real store, as totals only.
- No account, no key, and no data leaves the store.
- It is published on npm with Medusa's plugin keywords. Medusa collects its integrations page from npm. Its documentation says only third-party integrations are listed, but plugins like ours are already there, so listing is likely, not certain.

## 1. The idea

A service that a SaaS company adds to its product, so its customers understand their own numbers.

- **Insight:** what changed, and in which part. Example: "Sales are 15% below your usual week. Most of the drop is Skincare from Social."
- **Benchmark:** is that normal compared with similar customers? Example: "Similar stores fell 4%."

Neither one states the cause. The system points to the place, and the owner investigates.

First field: **online stores**. The metric is sales, divided by category and traffic source. The design stays general, so other fields can be added later without new tables, once the engine is tested on their data.

**Two stages**

1. **First version: a free plugin for Medusa**, an open-source online store platform. It runs on the store's own server, so no data leaves it. Here the user is one store. Insights only.
2. **Later: the full service** for SaaS companies that host many stores. This is the system in the PDF. Benchmarks belong here, because they need many similar stores.

The engine is the same in both.

## 2. Decisions

### Agreed with Mohanad

| Decision | Reason |
|---|---|
| Insights and benchmarks in one product | Each answers a question the other cannot |
| **Start with something we can get real data for** | We cannot get real stores to join at the beginning, so nothing may depend on that |
| Online stores first, design stays general | Real data and an open system both exist. Other fields may work, but each must be tested first, see section 5 |
| Stores stay the first field, confirmed after checking other fields | Tested on real sales. Next field after the first version: website visits (Umami), not tested yet |
| First version is a Medusa plugin | A real system we can build on without asking anyone, in Node.js and TypeScript |
| When the whole store falls together, show a neutral message | "The whole store was quieter: 24% below its usual week." No section is blamed |
| 12 weeks of history before the first result | The only length tested so far. Try 8 weeks on the real data. A store with old orders gets its first result at once |
| One finding per store per week | The owner knows where to start |
| Detect with the number of order lines, and show the money next to it | Steadier on the real store, see section 5 |
| Report only a segment that fell, and never one above 60% of the store | The real data showed wrong alerts without this, see section 4 |
| The plugin reads orders when it checks, and saves only the result | Simple, no second copy of the data, works on old orders. Approved 27 December 2026 |
| It wakes hourly and analyses each finished week once | Medusa does not retry failed jobs, so a failure costs one hour |
| First split: the product's category, at every level of the category tree. Second split: sales channel, or country if there is one channel. No second split with one channel and one country | Each order line belongs to one branch, so nothing is counted twice |
| "Whole store fell" appears from 20% | With 10% it would appear in 16 of 92 real weeks, with 20% in 6 |
| Must cost nothing to finish | Condition from the start |
| The full system (API, queue, worker, database) is stage two | See `Insights_Platform_System_Design.pdf` |
| Work with the Superpowers workflow | Plan first, tests before code, review after |
| No code until Mohanad says so | Asked on 27 December 2026 |

### Proposed, not yet confirmed

| Proposal | Reason |
|---|---|
| Compare each part of a store with the rest of the same store first | Works with one store. Comparing stores needs 21 similar ones |
| Receive daily totals, never orders or customer names | Less private data, and small storage |
| Weekly analysis, not daily | Weekly totals are steadier, so fewer false alarms |
| The SaaS stores the results and shows them | Its pages keep working if we are down |
| PostgreSQL, with the job queue (pg-boss) inside it | One system to run, and it is free |
| Local PostgreSQL for development, Neon when online | Same database in both places |
| Node.js, TypeScript, NestJS, React, Vitest | |
| A fixed formula, not a language model | Same input gives the same output, and it can be tested |
| Build 9 of the 13 tables first | `members`, `webhooks`, `benchmarks` and `feedback` can wait |

## 3. Build order

1. **Get the real data. Done.** *Online Retail II*, real sales from one UK online retailer over two years. No store has to agree to anything.
2. **Engine:** calculations only. No database, network, clock or randomness. Its input is designed around that real data.
3. **Run the engine on the real data.** If it fails here, change it before building more.
4. Run Medusa locally and import the same sales into it. **Medusa is the system, not the data: it starts empty.**
5. Turn the engine into a Medusa plugin, with the insight card in its admin panel.
6. Publish it for free on npm and GitHub, then show it to Medusa developers on Discord with the same picture and accuracy.
7. **Stage two:** database and API, queue and worker, webhook, dashboard, benchmarks.

**Real data we can use without asking anyone**

| Data | Good for | Limits |
|---|---|---|
| *Online Retail II* (UCI, CC BY 4.0) | **Insights:** one store, two years, 1,067,371 rows | No category or traffic source. Product group and country stand in. Many buyers are wholesalers |
| *Olist* (Brazil, CC BY-NC-SA) | **Benchmarks:** 3,095 sellers, about 100,000 orders | About 32 orders per seller on average, so most are too small. The license does not allow commercial use |

*Online Retail II* is downloaded and checked, see section 5. *Olist* is not.

## 4. The first part: the engine

**Input:** one store, 13 complete weekly totals for each segment. The last week is the one being analysed. A segment is one combination of a category path and a channel or country, such as `{ path: ["Clothing", "Women", "Dresses"], side: "Marketplace" }`. The exact input is in the design, section 5.

**Output:** exactly one of these: one finding, a neutral "whole store fell" message, "not enough history", or nothing.

**Method**

1. Build every candidate: every category at every level (it includes everything below it), each channel or country, and every category with each of those. Judge a candidate only if its own average and the average of the rest of the store are above zero in all nine comparisons: this week and the 8 before.
2. `change` = this week against the average of the previous 4 weeks, in percent.
3. `gap` = change of the candidate − change of the rest of the store.
4. Calculate the same gap for each of the 8 weeks before. `MAD` = 1.4826 × the median distance from their median.
5. `share` = the candidate's 4-week average ÷ the store's 4-week average.
6. `pool` = the median, over all candidates, of `MAD × √share`.
7. `noise` = the largest of: the candidate's own MAD, `pool ÷ √share`, and 1.
8. `impact` = gap × share.
9. Report a candidate only if `gap ÷ noise ≤ −4` **and** `impact ≤ −8`.
10. If several pass, keep those with at least 80% of the largest impact and choose the most specific one: one point for each category level, and one for a channel or country. Then the largest impact, then alphabetical order.

**Worked example (simulated beauty store)**

| | Usual week | This week | Change |
|---|---|---|---|
| Whole store | 108,959 | 92,186 | −15.4% |
| Skincare from Social | 15,039 | 2,026 | −86.5% |
| Rest of the store | 93,919 | 90,160 | −4.0% |

Gap −82.5, which is 4.8 times the noise. Impact −11.4. Both limits pass, so it is reported.

**Rules that must always hold**

- Multiplying all sales by 10 does not change which segment is reported, for a store that already has the minimum of 100 order lines.
- The order of the input does not matter.
- Running twice gives the same result.

**Two more rules, found on the real data and approved**

- Report a segment only if its own sales fell. Without this rule, the method blamed segments that had grown, only because the rest of the store grew faster.
- Do not report a segment that is more than 60% of the store. "The UK fell" is not a useful place when the UK is 86% of sales.

**Whole store fell:** used only when no segment passes step 9 and the store's total fell. It appears from a 20% fall.

**Special cases:** a segment that cannot be judged (step 1) is not reported, but counts in the store total. A closed week needs no special rule. A store with fewer than 100 order lines in a usual week gets "not enough data".

## 5. What we know so far

### Simulated stores

10,000 cases that were not used to choose the limits.

| Method | Alerts that were real | Segment problems found |
|---|---|---|
| Alert when sales fall 10% | 29% | not applicable |
| Segment against the rest of its store (chosen) | 95% | 55% |
| Segment against similar stores | 97% | 64% |

**Main weakness:** in small stores, with about 84 orders a week, only 12% of problems are found. In medium stores it is 62%, and in large stores 96%.

These numbers come from the first simulation, before the plugin's engine was written. The plugin's own numbers for each store size are in the README.

### Real store: *Online Retail II* (27 December 2026)

After cleaning: 39,328 orders over two years (39,516 before sales that were cancelled later are removed), about 345 orders in a normal week.

**Cleaning rules**

- 1 to 9 December 2010 appears in both sheets. Keep one copy (22,523 repeated rows).
- Remove cancelled invoices (they start with `C`) and the sales they cancel, zero or negative prices, and lines that are not products, such as postage and fees.
- The store closes for about 10 days at Christmas. Weeks near it are not normal weeks.
- There is no category, so product groups were made from words in the product names. 18% of sales fell into "other".

**Test:** drops were added to the last week of each window, in segments that are at least 10% of the store. The two corrections in section 4 were applied. They were chosen on this same data, so another store must confirm them.

| Measured by | Sales of the segment stop | Fall by 80% | Fall by 50% | Alerts without an added drop |
|---|---|---|---|---|
| Money | 84% found | 66% found | 21% found | 0 in 55 weeks |
| Number of order lines | 97% found | 93% found | 61% found | 1 in 75 weeks |

Segments here are product group and UK or abroad. The alert "sales fell 10%" would have fired in 11 of the 55 weeks and 14 of the 75.

**Why money is harder:** 9% of orders are over 1,000 pounds and make up 44% of sales, so one large buyer can move a whole week. So the engine runs on order lines, and the money is shown next to the result.

### Real hotels (27 December 2026): the method does not work as it is

119,390 real bookings from two hotels, divided by market segment and Portugal or abroad. When a segment stopped completely, the engine found it in only 9% to 23% of cases. Group bookings make the weeks jump too much. So the engine needs fairly steady numbers, and every new field must be tested before we build for it.

### Database and queue

The database and queue design was tested on a local PostgreSQL 19: 4 platforms sending at once, 1.6 million rows, 3 workers, and a worker killed in the middle of a job. Nothing was lost or counted twice.

**Not tested:** a second real store, Render, Neon, webhook retries, and the API of stage two. The plugin was tested inside Medusa 2.18.0 and 2.25.5, and as an installed package in new stores on 2.18.0 and 2.25.6. Nobody has confirmed that they would pay for this.

## 6. Limits we found

- **Shopify:** its API terms do not allow comparing stores using merchant data, so a Shopify benchmark app is ruled out.
- **OnlyBoth** already sells benchmarking to SaaS companies.
- **Render free plan:** the service sleeps after 15 quiet minutes.
- **Neon free plan:** 1 GB of storage and limited running hours, so the database must be allowed to sleep.

### Who else does this (checked 27 December 2026, from public pages only)

| Product | What it does | Names where a drop happened? |
|---|---|---|
| Agilo Analytics (Medusa) | Totals, charts, top products. About 8,000 downloads a month | No |
| Store Analytics v2 (Medusa) | Totals, compares two periods. About 5,700 downloads a month | No |
| Analytics Studio (Medusa) | Reports split by country, channel or product, change against the last period | No, the owner has to look |
| Pevey Analytics (Medusa) | Visitor events and checkout funnel | No |
| Medusa MCP (official, Medusa Cloud) | An AI agent can read orders and write reports when asked | Possible, but only when the owner asks |
| Causely (Shopify, free) | Breaks a revenue change down by channel, region, segment and product | Yes. 0 reviews |
| Matriq (WooCommerce) | Daily diagnosis; product-level cause is listed among its features | Partly. No reviews |

**What this means**

- We found nobody doing this automatically inside Medusa.
- Similar tools exist on Shopify and WooCommerce, and the ones we checked have no reviews. Demand is unproven.
- Our difference: runs by itself every week, stays silent when nothing is clear, tested on real sales, open source, and no data leaves the store.

## 7. Open questions

For the first version: see `docs/superpowers/specs/2026-12-28-medusa-plugin-design.md`. The package name is `medusa-plugin-weekly-check` and the licence is MIT. Mohanad decided both on 28 December 2026.

For stage two only:

3. Is the table called `tenants` or `stores`? Proposal: `tenants`.
4. Can one SaaS have stores in different currencies? Proposal: yes, add `currency` to `tenants`.
5. Can stores of one SaaS be in different time zones? The draft says no.
6. Do we keep the old finding when a week is analysed again? The draft says no.

## 8. How we work

- **The discussion chat** is for ideas, decisions and review. Decisions are written into this file.
- **The coding chat** reads this file, then builds. It does not change design decisions. If something is unclear or missing, it stops and asks Mohanad.
- Only the coding chat edits code.
- Mohanad approves each plan before any code.
- The expected numbers in the engine tests are calculated by hand, not by the engine.

## 9. Files

| File | What it is |
|---|---|
| `PROJECT_BRIEF.md` | This file |
| `superpowers/specs/2026-12-28-medusa-plugin-design.md` | **The first version.** Approved 28 December 2026 |
| `Medusa_Plugin_Design.pdf` | Replaced by the design above |
| `Insights_Platform_System_Design.pdf` | Stage two: the full system in drawings, 10 pages |
| `Insights_Platform_ERD.pdf` | Each table and why it exists. Draft |
| `Insights_Platform_ERD.dbml` | The same ERD, to edit in dbdiagram.io |
| `online+retail+ii/online_retail_II.xlsx` | The real sales data, 45 MB. Do not commit it to git |
