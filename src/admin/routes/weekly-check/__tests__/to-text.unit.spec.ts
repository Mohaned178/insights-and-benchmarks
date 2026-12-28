import { toText, type CardText, type WeeklyCheckRow } from "../to-text"

const NOW = new Date("2026-12-28T10:00Z")
/** The same value in weeks 0 to 11, then another one. */
const weeks = (before: number, last: number) => [...Array.from({ length: 12 }, () => before), last]

/** The picture in the design, section 8. */
const row = (changes: Partial<WeeklyCheckRow> = {}): WeeklyCheckRow => ({
  id: "1",
  week_start: "2026-12-21",
  status: "finding",
  section: { path: ["Clothing", "Women", "Dresses"], side: "Marketplace" },
  usual_count: 200,
  week_count: 10,
  store_change_pct: -18.5,
  usual_money: 80000,
  week_money: 4000,
  currency: "egp",
  history: [198, 205, 190, 202, 210, 196, 188, 204, 201, 207, 195, 197, 10],
  sections: null,
  engine_version: "1",
  created_at: "2026-12-28T09:00:00.000Z",
  ...changes,
})
const fell = (
  path: string[] | null,
  side: string | null,
  usual_count: number,
  week_count: number
) => row({ section: { path, side }, usual_count, week_count })
const wholeStore = (sections: WeeklyCheckRow["sections"]) =>
  row({ status: "whole_store", section: null, store_change_pct: -24, sections })
const notEnough = (history: number[], usual_count: number | null) =>
  row({ status: "not_enough_data", section: null, store_change_pct: null, history, usual_count })

/** Without the two invisible characters around each name. They have their own test. */
const text = (saved: WeeklyCheckRow | null, now = NOW): CardText =>
  JSON.parse(JSON.stringify(toText(saved, now)).replace(/[\u2068\u2069]/g, ""))

const nothingElse = { late: null, details: [], bars: [], facts: [], categories: [], closing: [] }

describe("a section that fell", () => {
  it("reads like the picture in the design", () => {
    const { bars, ...words } = text(row())

    expect(words).toEqual({
      week: "Week of 21 Dec 2026",
      late: null,
      title: "Dresses from Marketplace fell 95%",
      details: ["In Clothing › Women. 10 lines this week, usually 200."],
      facts: [
        { name: "Value", value: "4,000 EGP this week, usually 80,000 EGP" },
        { name: "Whole store", value: "18.5% below its usual week" },
      ],
      categories: [],
      closing: [
        "Start by looking at Dresses in Marketplace.",
        "This shows where sales fell, not why.",
      ],
    })
    expect(bars).toHaveLength(13)
  })

  it.each([
    [
      "one level and no side",
      fell(["Bags"], null, 100, 40),
      "Bags fell 60%",
      "40 lines this week, usually 100.",
      "Start by looking at Bags.",
    ],
    [
      "only a side",
      fell(null, "Egypt", 250, 150),
      "Sales from Egypt fell 40%",
      "150 lines this week, usually 250.",
      "Start by looking at sales in Egypt.",
    ],
    [
      "no category, abroad, one line",
      fell(["No category"], "Abroad", 80, 1),
      "Products without a category from abroad fell 98.8%",
      "1 line this week, usually 80.",
      "Start by looking at products without a category abroad.",
    ],
    [
      "an unknown channel, no lines",
      fell(["Home"], "Unknown channel", 1902.25, 0),
      "Home from an unknown channel fell 100%",
      "0 lines this week, usually 1,902.",
      "Start by looking at Home in an unknown channel.",
    ],
    [
      "an unknown country",
      fell(["Home"], "Unknown country", 100, 50),
      "Home from an unknown country fell 50%",
      "50 lines this week, usually 100.",
      "Start by looking at Home in an unknown country.",
    ],
  ])("names %s", (_, saved, title, detail, start) => {
    expect(text(saved)).toMatchObject({
      title,
      details: [detail],
      closing: [start, "This shows where sales fell, not why."],
    })
  })

  it.each([
    [4000.25, 4000, "Bags fell 0.1%"],
    [3000, 1, "Bags fell 99.9%"],
    [3000, 0, "Bags fell 100%"],
  ])("shows a fall from %d to %d as '%s'", (usual, current, title) => {
    expect(text(fell(["Bags"], null, usual, current)).title).toBe(title)
  })

  it.each([
    [3.24, "3.2% above its usual week"],
    [0.04, "the same as its usual week"],
    [-0.04, "the same as its usual week"],
    [-99.98, "99.9% below its usual week"],
    [-100, "100% below its usual week"],
    [150, "150% above its usual week"],
  ])("shows a store change of %d as '%s'", (store_change_pct, value) => {
    expect(text(row({ store_change_pct })).facts[1]).toEqual({ name: "Whole store", value })
  })

  it("leaves out the money if there are several currencies", () => {
    const { facts } = text(row({ currency: null, usual_money: null, week_money: null }))

    expect(facts).toEqual([{ name: "Whole store", value: "18.5% below its usual week" }])
  })

  it("measures the bars against the highest week", () => {
    expect(text(row({ history: weeks(200, 50) })).bars).toEqual(weeks(100, 25))
  })
})

describe("the other states", () => {
  it("has not checked yet", () => {
    expect(text(null)).toEqual({
      ...nothingElse,
      week: null,
      title: "Not checked yet. The first check runs within an hour.",
    })
  })

  it("shows every category when the whole store fell", () => {
    const saved = wholeStore([
      { category: "Clothing", usual: 300, current: 220 },
      { category: "Home", usual: 200, current: 160 },
    ])

    expect(text(saved)).toEqual({
      ...nothingElse,
      week: "Week of 21 Dec 2026",
      title: "The whole store was quieter: 24% below its usual week",
      categories: [
        { name: "Clothing", current: "220", usual: "300" },
        { name: "Home", current: "160", usual: "200" },
      ],
    })
  })

  it("puts the largest category first, and leaves none out", () => {
    const saved = wholeStore([
      { category: "Old", usual: 0, current: 0 },
      { category: "New", usual: 0.25, current: 2 },
      { category: "No category", usual: 150, current: 100 },
      { category: "Home", usual: 250, current: 180 },
    ])

    expect(text(saved).categories).toEqual([
      { name: "Home", current: "180", usual: "250" },
      { name: "No category", current: "100", usual: "150" },
      { name: "New", current: "2", usual: "0" },
      { name: "Old", current: "0", usual: "0" },
    ])
  })

  it("found no clear drop", () => {
    expect(text(row({ status: "none", section: null }))).toEqual({
      ...nothingElse,
      week: "Week of 21 Dec 2026",
      title: "No clear drop this week.",
      details: ["Small drops can be missed."],
    })
  })

  it.each([
    [[40, 41, 42, 43, 44, 45, 46, 47], null, "Collecting history: 7 of 12 weeks."],
    [[40], null, "Collecting history: 0 of 12 weeks."],
    [[], null, "Collecting history: 0 of 12 weeks."],
    [
      weeks(60, 60),
      60.4,
      "Too few sales to check: about 60 lines in a usual week. At least 100 are needed.",
    ],
    [
      weeks(100, 100),
      99.75,
      "Too few sales to check: about 99 lines in a usual week. At least 100 are needed.",
    ],
    [
      weeks(1, 1),
      1.75,
      "Too few sales to check: about 1 line in a usual week. At least 100 are needed.",
    ],
  ])("has not enough data: %j, usually %d", (history, usual, title) => {
    expect(text(notEnough(history, usual))).toEqual({
      ...nothingElse,
      week: "Week of 21 Dec 2026",
      title,
    })
  })
})

describe("an old check", () => {
  it("is not late after exactly 9 days", () => {
    expect(text(row(), new Date("2027-01-06T09:00:00.000Z")).late).toBeNull()
  })

  it("shows the day of the check on the owner's own calendar", () => {
    // The tests run in New York, where it is still the evening of 27 December.
    const saved = row({ created_at: "2026-12-28T02:00:00.000Z" })

    expect(text(saved, new Date("2027-01-10T12:00Z")).late).toBe(
      "Last checked on 27 Dec 2026. The check has not run since then."
    )
  })

  it("is late after more than 9 days, and still shows the result", () => {
    expect(text(row(), new Date("2027-01-06T09:00:00.001Z"))).toEqual({
      ...text(row()),
      late: "Last checked on 28 Dec 2026. The check has not run since then.",
    })
  })
})

it("keeps the direction of each name apart from the sentence", () => {
  const { title, details, closing } = toText(
    row({ section: { path: ["ملابس", "نساء"], side: "السوق" } }),
    NOW
  )

  expect(title).toBe("\u2068نساء\u2069 from \u2068السوق\u2069 fell 95%")
  expect(details[0]).toBe("In \u2068ملابس\u2069. 10 lines this week, usually 200.")
  expect(closing[0]).toBe("Start by looking at \u2068نساء\u2069 in \u2068السوق\u2069.")
})
