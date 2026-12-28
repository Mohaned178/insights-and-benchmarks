import type { EngineResult } from "../../engine"
import type { Counted } from "../count"
import { toRow } from "../to-row"

const about = { week: "2026-12-21", engineVersion: "1" }
/** The same value in weeks 0 to 11, then another one. */
const weeks = (before: number, last: number) => [...Array.from({ length: 12 }, () => before), last]

const counted = (changes: Partial<Counted> = {}): Counted => ({
  weekCount: 13,
  split: "country",
  currency: "eur",
  sections: [
    { path: ["clothing", "dresses"], side: "eg", weeks: weeks(100, 50), money: weeks(1000, 500) },
    { path: ["clothing", "shirts"], side: "abroad", weeks: weeks(40, 40), money: weeks(400, 400) },
    { path: ["home"], side: "eg", weeks: weeks(300, 300), money: weeks(3000, 3000) },
  ],
  ...changes,
})
const nameOf = {
  category: (id: string) => ({ clothing: "Clothing", dresses: "Dresses", home: "Home" })[id] ?? "?",
  channel: (id: string) => ({ sc_market: "Market" })[id] ?? "?",
}
const finding = (path: string[] | null, side: string | null): EngineResult => ({
  ...about,
  status: "finding",
  path,
  side,
  weeks: weeks(140, 90),
  usual: 140,
  current: 90,
  storeChangePct: -11.5,
})
const notEnough = (counts: number[], usual: number | null): EngineResult => ({
  ...about,
  status: "not_enough_data",
  weeks: counts,
  usual,
})

describe("toRow", () => {
  it("writes a section with everything below it", () => {
    expect(toRow(finding(["clothing"], null), counted(), nameOf)).toEqual({
      week_start: "2026-12-21",
      status: "finding",
      section: { path: ["Clothing"], side: null },
      usual_count: 140,
      week_count: 90,
      store_change_pct: -11.5,
      usual_money: 1400,
      week_money: 900,
      currency: "eur",
      history: weeks(140, 90),
      sections: null,
      engine_version: "1",
    })
  })

  it("writes one side of all categories", () => {
    expect(toRow(finding(null, "eg"), counted(), nameOf)).toMatchObject({
      section: { path: null, side: "Egypt" },
      usual_money: 4000,
      week_money: 3500,
    })
  })

  it("writes one side of one section", () => {
    expect(toRow(finding(["clothing"], "eg"), counted(), nameOf)).toMatchObject({
      section: { path: ["Clothing"], side: "Egypt" },
      usual_money: 1000,
      week_money: 500,
    })
  })

  it("writes the whole store with its top categories", () => {
    const result: EngineResult = {
      ...about,
      status: "whole_store",
      categories: [
        { category: "clothing", usual: 140, current: 90 },
        { category: "home", usual: 300, current: 200 },
      ],
      weeks: weeks(440, 290),
      usual: 440,
      current: 290,
      storeChangePct: -34,
    }

    expect(toRow(result, counted(), nameOf)).toMatchObject({
      section: null,
      sections: [
        { category: "Clothing", usual: 140, current: 90 },
        { category: "Home", usual: 300, current: 200 },
      ],
      usual_money: 4400,
      week_money: 3900,
    })
  })

  it("writes the store's numbers when no section fell", () => {
    const result: EngineResult = {
      ...about,
      status: "none",
      weeks: weeks(440, 430),
      usual: 440,
      current: 430,
      storeChangePct: -2.5,
    }

    expect(toRow(result, counted(), nameOf)).toMatchObject({
      status: "none",
      section: null,
      sections: null,
      usual_count: 440,
      week_count: 430,
      store_change_pct: -2.5,
      usual_money: 4400,
      week_money: 3900,
      history: weeks(440, 430),
    })
  })

  describe("without enough data", () => {
    it("writes the weeks of a new store", () => {
      const sections = [{ path: ["home"], side: null, weeks: [40, 50], money: [400, 500] }]

      expect(toRow(notEnough([40, 50], null), counted({ weekCount: 2, sections }), nameOf)).toMatchObject({
        status: "not_enough_data",
        section: null,
        sections: null,
        usual_count: null,
        week_count: 50,
        store_change_pct: null,
        usual_money: null,
        week_money: 500,
        history: [40, 50],
      })
    })

    it("writes a store without a complete week", () => {
      expect(toRow(notEnough([], null), counted({ weekCount: 0, sections: [] }), nameOf)).toMatchObject({
        usual_count: null,
        week_count: null,
        store_change_pct: null,
        usual_money: null,
        week_money: null,
        history: [],
      })
    })

    it("does not round the usual week", () => {
      expect(toRow(notEnough(weeks(99.75, 80), 99.75), counted(), nameOf)).toMatchObject({
        usual_count: 99.75,
        week_count: 80,
        store_change_pct: null,
      })
    })

    it("writes an old store without orders in the 13 weeks", () => {
      const empty = counted({ sections: [], currency: null, split: null })

      expect(toRow(notEnough(weeks(0, 0), 0), empty, nameOf)).toMatchObject({
        usual_count: 0,
        week_count: 0,
        usual_money: null,
        week_money: null,
        currency: null,
        history: weeks(0, 0),
      })
    })
  })

  it("writes no money for several currencies", () => {
    expect(toRow(finding(["clothing"], null), counted({ currency: null }), nameOf)).toMatchObject({
      usual_money: null,
      week_money: null,
      currency: null,
    })
  })

  it.each([
    ["channel", "sc_market", "Market"],
    ["channel", "unknown_channel", "Unknown channel"],
    ["country", "abroad", "Abroad"],
    ["country", "unknown_country", "Unknown country"],
    ["country", "eg", "Egypt"],
    ["country", "egypt", "egypt"],
  ] as const)("names the %s %s", (split, side, name) => {
    expect(toRow(finding(null, side), counted({ split }), nameOf).section!.side).toBe(name)
  })

  it("names the lines without a category", () => {
    expect(toRow(finding(["no_category"], null), counted(), nameOf).section!.path).toEqual(["No category"])
  })
})
