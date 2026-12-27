# Real store test: how to repeat it

The exact steps behind the accuracy numbers in `PROJECT_BRIEF.md`, section 5. Written from the original test scripts, 28 December 2026.

File: `docs/online+retail+ii/online_retail_II.xlsx`, both sheets, 1,067,371 rows. Never commit it.

## 1. Clean the rows, in this order

1. Drop from the second sheet every invoice number that also exists in the first sheet (1 to 9 December 2010).
2. Drop invoices that start with `C`.
3. Keep only product codes that start with five digits.
4. Keep only quantity above 0 and price above 0. Now 1,014,945 rows in 39,516 orders.
5. Remove sales that were cancelled later. Take the `C` rows from the original file, without exact duplicates and without rows that have no customer. For each one, remove the earliest sale with the same customer, product code and opposite quantity, dated on or before the cancellation. Use each cancellation once.

Result: **1,008,716 rows**. Each row is one order line.

## 2. Product groups

Put the product description in capitals. The first group with a matching word wins, in the order below. A match can be inside a longer word, so `TIN` also matches `SETTING`. No match: `other`.

| Order | Group | Words |
|---|---|---|
| 1 | christmas | CHRISTMAS, XMAS, ADVENT, SANTA, REINDEER, SNOWFLAKE, SNOWMAN |
| 2 | bags | BAG, HANDBAG, PURSE, SHOPPER, LUGGAGE, RUCKSACK |
| 3 | kitchen | MUG, CUP, TEA, CAKE, PLATE, BOWL, JAM, LUNCH, BOTTLE, KITCHEN, BAKING, SPOON, GLASS, TIN, TRAY, NAPKIN, JUG, CUTLERY, COASTER, APRON, EGG, RECIPE, COFFEE, JAR, FOOD, SNACK, DOILY |
| 4 | lights and candles | LIGHT, CANDLE, LANTERN, LAMP, INCENSE |
| 5 | paper and party | CARD, PAPER, WRAP, NOTEBOOK, PENCIL, STICKER, TISSUE, RIBBON, PEN, BUNTING, BALLOON, PARTY, GARLAND, STATIONERY, CHALK, TAPE |
| 6 | decor | SIGN, FRAME, CLOCK, HEART, HANGER, HOOK, DOORMAT, CUSHION, MIRROR, DRAWER, CABINET, DECORATION, HOLDER, WALL, BOX, FLOWER, WREATH, KNOB, STAND |

Second split: `UK` when the country is United Kingdom, otherwise `abroad`. That gives 14 sections.

**Check:** total order lines per section over the whole file.

| Group | UK | abroad |
|---|---|---|
| christmas | 42,955 | 2,879 |
| bags | 93,226 | 8,058 |
| kitchen | 266,968 | 27,901 |
| lights and candles | 54,417 | 3,479 |
| paper and party | 105,755 | 9,072 |
| decor | 193,569 | 12,164 |
| other | 172,948 | 15,325 |

## 3. Weeks

- Weeks run Monday to Sunday. The first starts on 30 November 2009. The last, 5 December 2011, is incomplete and is never tested.
- A week is tested only if it and the 12 weeks before it each have at least 3,500 order lines in the whole store. This leaves out the Christmas closures.
- That gives **75 weeks**: 29 March to 20 December 2010 (39 weeks), and 28 March to 28 November 2011 (36 weeks).

The 3,500 limit belongs to this test only. It is not an engine rule.

## 4. The test

1. **False alerts:** run the engine on each of the 75 weeks, unchanged. Count the findings.
2. **Added drops:** use the 74 weeks that gave no finding. In each one, take every section (group and side) whose 4-week average is at least 10% of the store. Reduce its last week, one section at a time, and run the engine. Do not round the reduced number.
3. **Found** means any finding was reported. **Exact** means it named that section.

## 5. Expected result

With the 80% rule and the new zero-average rule.

| Test | Cases | Found | Exact |
|---|---|---|---|
| No drop added | 75 weeks | 1 alert: abroad, week of 12 September 2011 | |
| Section stops | 319 | 311 (97%) | 311 |
| Section falls 80% | 319 | 296 (93%) | 293 |
| Section falls 50% | 319 | 194 (61%) | 188 |
| A whole group stops (10% to 60% of the store) | 351 | 337 (96%) | 6 |

The one alert is a real fall: abroad went from 987 to 368 lines. It counts as an alert because no drop was added.

The last row is the known limit. The UK is about 92% of the order lines, so a whole group is nearly always named as "group in UK".

**Limits of this test:** the groups are made from words, not real categories, and there is only one level of them. The engine's own rules were adjusted on this same data, so a second store must confirm them.
