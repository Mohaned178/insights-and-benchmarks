# Weekly check for Medusa

[![tests](https://github.com/Mohaned178/insights-and-benchmarks/actions/workflows/tests.yml/badge.svg)](https://github.com/Mohaned178/insights-and-benchmarks/actions/workflows/tests.yml)

A free Medusa plugin that checks your store's sales once a week and tells you which part fell, and by how much. It says where, never why. When nothing is clear, it says so.

![The Weekly check page: Dresses from Marketplace fell 95%, 10 lines this week, usually 200](https://raw.githubusercontent.com/Mohaned178/insights-and-benchmarks/main/docs/weekly-check.png)

*An example with an invented store.*

## Is it for your store?

- You use Medusa 2.18 or newer. Tested with 2.18.0, 2.25.5 and 2.25.6.
- You sell about 300 order lines a week or more. An order line is one product variant in one order: three of the same shirt count as one. Under 100 lines in a usual week there is no check, and the page says so.
- You have orders from 13 full weeks: the checked week and the 12 before it. The week of your very first order does not count, because it may be incomplete. Old orders count, so a store with enough history gets its first result within an hour. In a new store the page counts up, for example "Collecting history: 7 of 12 weeks."
- There is something to compare: products in at least two categories, or sales in more than one channel or country.

## Install

1. If you still want to import old orders, do it first, with their original dates. Medusa's own way to create an order has no field for the date, so look at `created_at` in the `order` table after the import.

2. Install the plugin in the folder of your Medusa backend. In a project made with `create-medusa-app` this is usually `apps/backend`.

   ```bash
   npm install medusa-plugin-weekly-check
   ```

   With pnpm: `pnpm add medusa-plugin-weekly-check`. Follow [Medusa's pnpm guide](https://docs.medusajs.com/learn/configurations/pnpm) first. From pnpm 11 on, `.npmrc` no longer works for this: put the guide's four names under `publicHoistPattern` in `pnpm-workspace.yaml`.

3. Add it to `medusa-config.ts`, with your store's time zone:

   ```ts
   module.exports = defineConfig({
     // ...
     plugins: [
       {
         resolve: "medusa-plugin-weekly-check",
         options: { timezone: "Europe/Berlin" },
       },
     ],
   })
   ```

4. Create its table:

   ```bash
   npx medusa db:migrate
   ```

5. Build and start Medusa as you always do. "Weekly check" is now in the admin menu.

The check runs at the start of every hour, and stops at once if the last finished week already has a result. It needs a server in Medusa's worker mode `shared`, which is the default, or `worker`.

**Set `timezone` and import old orders before the first start.** A saved result never changes, so a wrong first result stays until the next week ends.

## Settings

Both are optional.

| Name | Default | Meaning |
|---|---|---|
| `timezone` | `UTC` | An IANA name, such as `Africa/Cairo` |
| `weekStart` | `monday` | The first day of your week, such as `sunday` |

A wrong name or value stops Medusa at the start, with an error that names the setting. A `timezone` that is `undefined`, for example from a missing environment variable, counts as not set.

## What the page says

| What happened | The page |
|---|---|
| Just installed | "Not checked yet. The first check runs within an hour." If this stays, look for an error in the server's log |
| One part of the store fell clearly | "Dresses from Marketplace fell 95%", with the last 13 weeks, the value, and the whole store |
| The whole store fell by 20% or more, and no part stands out | "The whole store was quieter: 24% below its usual week", with every top category |
| Nothing clear, or the whole store fell by less than 20% | "No clear drop this week. Small drops can be missed." |
| Not enough weeks yet | "Collecting history: 7 of 12 weeks." |
| Too few sales | "Too few sales to check: about 60 lines in a usual week. At least 100 are needed." |
| The check stopped running | After 9 days, above the last result: "Last checked on 28 Dec 2026. The check has not run since then." Look for an error in the server's log, and check the worker mode |

A part is a category at any level, a sales channel, or a category in one channel. If all your orders come from one channel, countries are used instead: your main country, and everything abroad. With one channel and one country, only categories are compared.

"Usually" is the average of the 4 weeks before. A part is only reported if it fell more than the rest of the store, and more than its normal ups and downs. Cancelled orders and drafts are not counted. The value is before discounts, and left out if the orders use more than one currency. It is only shown: the check uses the number of lines.

## How accurate is it?

We tested it on two years of a real shop's sales, about one million order lines. That shop sells about 8,000 lines in a usual week. **In a smaller store more drops are missed.** See the last table.

- **75 weeks, unchanged:** a part was named once. Sales abroad had really fallen that week, from 987 lines to 368. In 5 other weeks the page would say that the whole store was quieter. Weeks around the Christmas closures were left out.
- **Drops that we added,** to parts of at least 10% of the shop:

| Added drop | Cases | Found | Right part named |
|---|---|---|---|
| Sales stop | 319 | 311 (97%) | 311 |
| Sales fall by 80% | 319 | 296 (93%) | 293 |
| Sales fall by 50% | 319 | 194 (61%) | 188 |
| A whole product group stops, in every country | 351 | 337 (96%) | 6 |

The last row shows a limit. About 92% of that shop's lines come from one country, so the page names the group *in that country*, not the whole group.

That shop has no category tree, so its products were grouped by words in their names. Stores with three levels of categories could only be simulated: with 1,000 lines a week, when a category of 10% to 60% of the store stopped, nearly every case was found, and about 8 of 10 had exactly the right name. The others named a different part, often only a piece of that category. The rules were tuned on the same real shop, and no second shop has confirmed them yet.

**The size of your store matters.** This table comes from simulated stores, so a real store can do better or worse. One part, 10% to 60% of the store, falls in the last week. We tested four kinds of part: a top, a middle and a lowest category, and a lowest category in one channel. Each range goes from the kind that is found least often to the kind that is found most often:

| Lines a week | Sales stop: found | Fall by 80%: found | Fall by 50%: found | False alerts |
|---|---|---|---|---|
| 200 | 63–89% | 35–71% | 8–28% | 0.8% |
| 300 | 84–96% | 59–85% | 14–44% | 1.0% |
| 500 | 96–99% | 78–95% | 25–66% | 0.6% |
| 1,000 | 99–100% | 89–98% | 34–82% | 0.4% |
| 8,000 | 100% | 94–99% | 36–88% | 0.0% |

A false alert is a week in which nothing fell, but a part was named. Falls by half are often missed in every store, so "No clear drop" does not mean that nothing fell.

Data: Chen, D. (2012). *Online Retail II* [Dataset]. UCI Machine Learning Repository. [doi.org/10.24432/C5CG6D](https://doi.org/10.24432/C5CG6D). License: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We cleaned and grouped it.

## What it cannot see

- **A second drop.** Only one part is named each week. If two parts fall at the same time, the page names one of them and does not mention the other.
- **Small parts.** Under about 8% of the store, a part is not reported even if its sales stop, unless the rest of the store grew.
- **Very large parts.** Above 60% of the store, a part is not named.
- **New parts.** For about its first nine weeks, a part cannot be reported.
- **Every channel at once.** If a category sells mostly in one channel or country, the page can name it with that one, although it fell in all of them.
- **The real date of imported orders,** if they carry the day of the import. Medusa has no other date, so the numbers are then wrong.
- **Exchanges.** Medusa adds the new items to the old order. In a category where about a fifth of the lines are exchanged later, old weeks grow, and the newest week can look like a drop.
- **Returns.** They are not subtracted.
- **Old category names.** Orders are counted under the category that a product has today.
- **Missed weeks.** Only the last finished week is checked. Weeks when the server was off are not filled in.

## Your data

- **It reads** the orders of the last 13 weeks, in small pages: their date, status, channel, currency, shipping country and lines, and the categories of the products. Once a week, or again the next hour if it failed. 100,000 orders took 75 seconds on Medusa 2.25.5 and 129 seconds on 2.18.0, on a normal computer.
- **It saves** one row a week, in its own table `weekly_check`: the result, the names of categories and of the channel or country, the weekly counts, and the value with its currency. Never customer names, emails, order numbers or product names.
- **Nothing leaves your store.** No telemetry, no outside requests.

## Questions and changes

Found a wrong result or a bug? Open an [issue](https://github.com/Mohaned178/insights-and-benchmarks/issues). How to run and test the project is in [CONTRIBUTING.md](https://github.com/Mohaned178/insights-and-benchmarks/blob/main/CONTRIBUTING.md), and what changed in each version in [CHANGELOG.md](https://github.com/Mohaned178/insights-and-benchmarks/blob/main/CHANGELOG.md).

## License

[MIT](https://github.com/Mohaned178/insights-and-benchmarks/blob/main/LICENSE)
