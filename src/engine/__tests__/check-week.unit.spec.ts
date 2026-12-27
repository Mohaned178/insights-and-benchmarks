import { checkWeek, type EngineInput, type EngineResult } from "../index"
import { example1, example2, example3, example4, flat, store } from "./stores"

const dressesInMarketStops = () => example3({ dressesMarket: 0 })
const dressesStops = () => example3({ dressesWeb: 0, dressesMarket: 0 })
const marketStops = () => example3({ dressesMarket: 0, shirtsMarket: 0, homeMarket: 0 })

const times = (factor: number, input: EngineInput): EngineInput => ({
  ...input,
  sections: input.sections.map((s) => ({ ...s, weeks: s.weeks.map((count) => count * factor) })),
})

const named = (result: EngineResult) =>
  result.status === "finding" ? { path: result.path, side: result.side } : result.status

describe("checkWeek: the result", () => {
  it("returns the whole finding (example 1a)", () => {
    expect(checkWeek(example1(0, 0, 300))).toEqual({
      week: "2026-12-21",
      engineVersion: "1",
      status: "finding",
      path: ["clothing"],
      side: null,
      weeks: [...Array(12).fill(200), 0],
      usual: 200,
      current: 0,
      storeChangePct: -40,
    })
  })

  it("names the lower category when only that one stops (1b)", () => {
    expect(checkWeek(example1(0, 100, 300))).toMatchObject({
      status: "finding",
      path: ["clothing", "dresses"],
      side: null,
      usual: 100,
      current: 0,
      storeChangePct: -20,
    })
  })

  it("names a section of exactly 60% of the store (1c)", () => {
    expect(checkWeek(example1(100, 100, 0))).toMatchObject({
      status: "finding",
      path: ["home"],
      side: null,
      storeChangePct: -60,
    })
  })

  it("reports a fall just above the noise limit (2, 37 lines)", () => {
    expect(checkWeek(example2(37))).toMatchObject({
      status: "finding",
      path: ["c"],
      usual: 100,
      current: 37,
      storeChangePct: -15.75,
    })
  })

  it("does not report a fall just under the noise limit (2, 38 lines)", () => {
    expect(checkWeek(example2(38))).toEqual({
      week: "2026-12-21",
      engineVersion: "1",
      status: "none",
      weeks: [380, 420, 390, 410, 380, 420, 390, 410, 380, 420, 390, 410, 338],
      usual: 400,
      current: 338,
      storeChangePct: -15.5,
    })
  })

  it("names a category in one channel (3a)", () => {
    expect(checkWeek(dressesInMarketStops())).toMatchObject({
      status: "finding",
      path: ["clothing", "dresses"],
      side: "market",
      usual: 90,
      current: 0,
      storeChangePct: -18,
    })
  })

  it("names a category without a channel when it stops in both (3b)", () => {
    expect(checkWeek(dressesStops())).toMatchObject({
      status: "finding",
      path: ["clothing", "dresses"],
      side: null,
      usual: 150,
      current: 0,
      storeChangePct: -30,
    })
  })

  it("names a channel without a category (3c)", () => {
    expect(checkWeek(marketStops())).toMatchObject({
      status: "finding",
      path: null,
      side: "market",
      usual: 200,
      current: 0,
      storeChangePct: -40,
    })
  })

  it("reports a new section from the first week it can be judged (4a)", () => {
    expect(checkWeek(example4(3))).toMatchObject({ status: "finding", path: ["new"] })
  })

  it("sees only the store when the new section cannot be judged (4b)", () => {
    expect(checkWeek(example4(4))).toMatchObject({ status: "whole_store", storeChangePct: -20 })
  })

  it("does not report a section that grew less than the rest (5a)", () => {
    const input = store([["a"], null, flat(100, 110)], [["b"], null, flat(100, 200)])

    expect(checkWeek(input)).toMatchObject({ status: "none", storeChangePct: 55 })
  })

  it("reports the whole store when the section is above 60% of it (5b)", () => {
    const input = store([["a"], null, flat(300, 150)], [["b"], null, flat(100, 100)])

    expect(checkWeek(input)).toMatchObject({ status: "whole_store", storeChangePct: -37.5 })
  })

  it("reports the whole store with its top categories at exactly 20% (5c)", () => {
    expect(checkWeek(example1(80, 80, 240))).toEqual({
      week: "2026-12-21",
      engineVersion: "1",
      status: "whole_store",
      weeks: flat(500, 400),
      usual: 500,
      current: 400,
      storeChangePct: -20,
      categories: [
        { category: "clothing", usual: 200, current: 160 },
        { category: "home", usual: 300, current: 240 },
      ],
    })
  })

  it("lists each top category once when there are channels", () => {
    const everythingFalls = example3({
      dressesWeb: 48,
      dressesMarket: 72,
      shirtsWeb: 24,
      shirtsMarket: 16,
      homeWeb: 168,
      homeMarket: 72,
    })

    expect(checkWeek(everythingFalls)).toMatchObject({
      status: "whole_store",
      storeChangePct: -20,
      categories: [
        { category: "clothing", usual: 200, current: 160 },
        { category: "home", usual: 300, current: 240 },
      ],
    })
  })

  it("reports nothing when everything falls 19% (5d)", () => {
    expect(checkWeek(example1(81, 81, 243))).toMatchObject({ status: "none", storeChangePct: -19 })
  })

  it("blames no section for a week without any sales", () => {
    expect(checkWeek(example1(0, 0, 0))).toMatchObject({
      status: "whole_store",
      current: 0,
      storeChangePct: -100,
    })
  })

  it("checks only the total of a store with one section", () => {
    expect(checkWeek(store([["a"], null, flat(200, 100)]))).toMatchObject({
      status: "whole_store",
      storeChangePct: -50,
    })
    expect(checkWeek(store([["a"], null, flat(200, 190)]))).toMatchObject({
      status: "none",
      storeChangePct: -5,
    })
  })

  it("checks only the total when no section can be judged", () => {
    const began = flat(100, 50).map((count, week) => (week < 4 ? 0 : count))

    expect(checkWeek(store([["a"], null, began], [["b"], null, began]))).toMatchObject({
      status: "whole_store",
      usual: 200,
      storeChangePct: -50,
    })
  })
})

describe("checkWeek: rules that are easy to break", () => {
  it("counts a section above 60% of the store in the pool", () => {
    const input = store(
      [["a"], null, flat(700, 700)],
      [["b"], null, flat(200, 100)],
      [["c"], null, [80, 120, 90, 110, 80, 120, 90, 110, 80, 120, 90, 110, 100]]
    )

    expect(checkWeek(input)).toMatchObject({ status: "none", storeChangePct: -10 })
  })

  it("measures the usual variation from the median gap, not from 0", () => {
    const doubling = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 0]
    const input = store([["a"], null, doubling], [["b"], null, flat(2000, 2000)])

    expect(checkWeek(input)).toMatchObject({ status: "finding", path: ["a"] })
  })

  it("reports an impact of exactly -8, whatever the decimal rounding", () => {
    const input = store([["a"], null, flat(9, 1)], [["b"], null, flat(91, 91)])

    expect(checkWeek(input)).toMatchObject({ status: "finding", path: ["a"] })
  })

  it("keeps exactly 80% of the largest impact, whatever the decimal rounding", () => {
    const input = store(
      [["t", "x"], null, flat(30, 0)],
      [["t", "y"], null, flat(25, 20)],
      [["r"], null, flat(50, 50)]
    )

    expect(checkWeek(input)).toMatchObject({ status: "finding", path: ["t", "x"] })
  })
})

describe("checkWeek: too little data", () => {
  const notEnough = (weeks: number[], usual: number | null) => ({
    week: "2026-12-21",
    engineVersion: "1",
    status: "not_enough_data",
    weeks,
    usual,
  })

  it("needs 13 weeks", () => {
    const weeks = Array(12).fill(200)
    const input = { ...store([["a"], null, weeks]), weekCount: 12 }

    expect(checkWeek(input)).toEqual(notEnough(weeks, null))
  })

  it("accepts a new store without any week", () => {
    expect(checkWeek({ ...store(), weekCount: 0 })).toEqual(notEnough([], null))
  })

  it("accepts an old store without any order", () => {
    expect(checkWeek(store())).toEqual(notEnough(Array(13).fill(0), 0))
  })

  it("does not round a usual week of 99.75 up to 100", () => {
    const weeks = [...Array(11).fill(100), 99, 0]

    expect(checkWeek(store([["a"], null, weeks]))).toEqual(notEnough(weeks, 99.75))
  })

  it("checks a store with a usual week of exactly 100", () => {
    expect(checkWeek(store([["a"], null, flat(100, 0)]))).toMatchObject({
      status: "whole_store",
      storeChangePct: -100,
    })
  })
})

describe("checkWeek: what must always hold", () => {
  it("gives the same result for the same input, and does not change it", () => {
    const input = dressesInMarketStops()
    const copy = structuredClone(input)

    expect(checkWeek(input)).toEqual(checkWeek(input))
    expect(input).toEqual(copy)
  })

  it.each([
    ["3a", dressesInMarketStops()],
    ["3b", dressesStops()],
    ["5c", example1(80, 80, 240)],
  ])("does not depend on the order of the sections (%s)", (_, input) => {
    const [first, ...others] = input.sections
    const result = checkWeek(input)

    expect(checkWeek({ ...input, sections: [...input.sections].reverse() })).toEqual(result)
    expect(checkWeek({ ...input, sections: [...others, first] })).toEqual(result)
  })

  it.each([
    ["1a", example1(0, 0, 300), { path: ["clothing"], side: null }],
    ["2", example2(37), { path: ["c"], side: null }],
    ["3a", dressesInMarketStops(), { path: ["clothing", "dresses"], side: "market" }],
    ["3b", dressesStops(), { path: ["clothing", "dresses"], side: null }],
    ["3c", marketStops(), { path: null, side: "market" }],
  ])("names the same section when every number is 10 times larger (%s)", (_, input, expected) => {
    expect(named(checkWeek(input))).toEqual(expected)
    expect(named(checkWeek(times(10, input)))).toEqual(expected)
  })

  it("still needs 100 lines, whatever the pattern", () => {
    expect(checkWeek(times(0.1, example1(0, 0, 300)))).toMatchObject({
      status: "not_enough_data",
      usual: 50,
    })
  })

  it("throws on bad input", () => {
    expect(() => checkWeek({ ...example1(0, 0, 300), weekCount: 14 })).toThrow(
      "weekCount must be a whole number"
    )
  })
})
