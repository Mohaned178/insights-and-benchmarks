// The steps and every expected number come from docs/Real_Store_Test.md.
import { existsSync } from "node:fs"
import { join } from "node:path"
import { checkWeek, type EngineResult, type Section } from "../src/engine"
import { cleanSales, readSales, type Sale } from "./read-sales"

const FILE = join(__dirname, "../docs/online+retail+ii/online_retail_II.xlsx")
const hasFile = existsSync(FILE)
if (!hasFile) console.warn(`Real store test skipped: ${FILE} is not on this computer.`)

jest.setTimeout(180_000)

const GROUPS: [group: string, words: string][] = [
  ["christmas", "CHRISTMAS XMAS ADVENT SANTA REINDEER SNOWFLAKE SNOWMAN"],
  ["bags", "BAG HANDBAG PURSE SHOPPER LUGGAGE RUCKSACK"],
  [
    "kitchen",
    "MUG CUP TEA CAKE PLATE BOWL JAM LUNCH BOTTLE KITCHEN BAKING SPOON GLASS TIN TRAY NAPKIN JUG CUTLERY COASTER APRON EGG RECIPE COFFEE JAR FOOD SNACK DOILY",
  ],
  ["lights and candles", "LIGHT CANDLE LANTERN LAMP INCENSE"],
  [
    "paper and party",
    "CARD PAPER WRAP NOTEBOOK PENCIL STICKER TISSUE RIBBON PEN BUNTING BALLOON PARTY GARLAND STATIONERY CHALK TAPE",
  ],
  [
    "decor",
    "SIGN FRAME CLOCK HEART HANGER HOOK DOORMAT CUSHION MIRROR DRAWER CABINET DECORATION HOLDER WALL BOX FLOWER WREATH KNOB STAND",
  ],
  ["other", ""], // every description contains "", so this one takes the rest
]
const SIDES = ["UK", "abroad"]

const groupOf = (description: string): string => {
  const text = description.toUpperCase()
  return GROUPS.find(([, words]) => words.split(" ").some((word) => text.includes(word)))![0]
}
const sideOf = (country: string) => (country === "United Kingdom" ? "UK" : "abroad")

const FIRST_MONDAY = 40147 // 30 November 2009, as Excel counts days
const WEEKS = 106
const LAST_FULL_WEEK = 104
const weekOf = (date: number) => Math.floor((Math.floor(date) - FIRST_MONDAY) / 7)
const dayOf = (week: number) =>
  new Date(Date.UTC(2009, 10, 30 + 7 * week)).toISOString().slice(0, 10)

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** The part of the store that `sections` had in the 4 weeks before the checked one. */
const shareOf = (sections: Section[], store: Section[]) => {
  const usual = (list: Section[]) => sum(list.flatMap(({ weeks }) => weeks.slice(8, 12)))
  return usual(sections) / usual(store)
}

;(hasFile ? describe : describe.skip)("the engine on the real store", () => {
  let rows: Sale[]
  let sales: Sale[]
  let store: Section[] // the 14 sections, with all 106 weeks
  let testWeeks: number[]
  let results: EngineResult[]

  const sectionsAt = (week: number): Section[] =>
    store.map((section) => ({ ...section, weeks: section.weeks.slice(week - 12, week + 1) }))

  const check = (week: number, sections: Section[]) =>
    checkWeek({ week: dayOf(week), weekCount: 13, sections })

  /** Cuts the last week of the chosen sections, then counts the findings and the exact ones. */
  const countFindings = (
    left: number,
    dropsIn: (sections: Section[]) => { path: string[]; side: string | null; cut: Section[] }[]
  ) => {
    const counts = { cases: 0, found: 0, exact: 0 }
    testWeeks.forEach((week, i) => {
      if (results[i].status === "finding") return
      const sections = sectionsAt(week)
      for (const { path, side, cut } of dropsIn(sections)) {
        const result = check(
          week,
          sections.map((section) =>
            cut.includes(section)
              ? { ...section, weeks: section.weeks.map((n, w) => (w === 12 ? n * left : n)) }
              : section
          )
        )
        counts.cases++
        if (result.status !== "finding") continue
        counts.found++
        if (result.path?.join() === path.join() && result.side === side) counts.exact++
      }
    })
    return counts
  }

  const eachLargeSection = (sections: Section[]) =>
    sections
      .filter((section) => shareOf([section], sections) >= 0.1)
      .map((section) => ({ path: section.path, side: section.side, cut: [section] }))

  const eachLargeGroup = (sections: Section[]) =>
    GROUPS.map(([group]) => ({
      path: [group],
      side: null,
      cut: sections.filter(({ path }) => path[0] === group),
    })).filter(({ cut }) => shareOf(cut, sections) >= 0.1 && shareOf(cut, sections) <= 0.6)

  beforeAll(() => {
    rows = readSales(FILE)
    sales = cleanSales(rows)

    store = GROUPS.flatMap(([group]) =>
      SIDES.map((side) => ({ path: [group], side, weeks: Array(WEEKS).fill(0) }))
    )
    const groups = new Map<string, string>()
    for (const { description, country, date } of sales) {
      if (!groups.has(description)) groups.set(description, groupOf(description))
      const section = store.find(
        ({ path, side }) => path[0] === groups.get(description) && side === sideOf(country)
      )!
      section.weeks[weekOf(date)]++
    }

    const isLarge = (week: number) => sum(store.map(({ weeks }) => weeks[week])) >= 3500
    testWeeks = Array.from({ length: LAST_FULL_WEEK + 1 }, (_, week) => week).filter(
      (week) => week >= 12 && Array.from({ length: 13 }, (_, i) => week - i).every(isLarge)
    )
    results = testWeeks.map((week) => check(week, sectionsAt(week)))
  })

  it("reads and cleans the same rows", () => {
    expect(rows).toHaveLength(1_067_371)
    expect(sales).toHaveLength(1_008_716)
  })

  it("has the same order lines in each section", () => {
    const totals = store.map(({ path, side, weeks }) => [path[0], side, sum(weeks)])

    expect(totals).toEqual([
      ["christmas", "UK", 42_955],
      ["christmas", "abroad", 2_879],
      ["bags", "UK", 93_226],
      ["bags", "abroad", 8_058],
      ["kitchen", "UK", 266_968],
      ["kitchen", "abroad", 27_901],
      ["lights and candles", "UK", 54_417],
      ["lights and candles", "abroad", 3_479],
      ["paper and party", "UK", 105_755],
      ["paper and party", "abroad", 9_072],
      ["decor", "UK", 193_569],
      ["decor", "abroad", 12_164],
      ["other", "UK", 172_948],
      ["other", "abroad", 15_325],
    ])
  })

  it("tests the same 75 weeks", () => {
    const days = testWeeks.map(dayOf)
    const in2010 = days.filter((day) => day < "2011")
    const in2011 = days.filter((day) => day >= "2011")

    expect([in2010.length, in2010[0], in2010.at(-1)]).toEqual([39, "2010-03-29", "2010-12-20"])
    expect([in2011.length, in2011[0], in2011.at(-1)]).toEqual([36, "2011-03-28", "2011-11-28"])
  })

  it("gives one alert when no drop is added", () => {
    const alerts = results.flatMap((result) =>
      result.status === "finding" ? [[result.week, result.path, result.side]] : []
    )

    expect(alerts).toEqual([["2011-09-12", null, "abroad"]])
  })

  it("finds sections that stop", () => {
    expect(countFindings(0, eachLargeSection)).toEqual({ cases: 319, found: 311, exact: 311 })
  })

  it("finds sections that fall 80%", () => {
    expect(countFindings(0.2, eachLargeSection)).toEqual({ cases: 319, found: 296, exact: 293 })
  })

  it("finds sections that fall 50%", () => {
    expect(countFindings(0.5, eachLargeSection)).toEqual({ cases: 319, found: 194, exact: 188 })
  })

  it("finds groups that stop on both sides", () => {
    expect(countFindings(0, eachLargeGroup)).toEqual({ cases: 351, found: 337, exact: 6 })
  })
})
