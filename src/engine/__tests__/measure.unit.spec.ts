import { buildCandidates } from "../candidates"
import { measure, percentChange, type Measured } from "../measure"
import type { EngineInput } from "../types"
import { example1, example2, example4, flat, store } from "./stores"

const measureStore = ({ weekCount, sections }: EngineInput): Measured[] => {
  const storeWeeks = Array.from({ length: weekCount }, (_, week) =>
    sections.reduce((total, { weeks }) => total + weeks[week], 0)
  )
  return measure(buildCandidates(sections), storeWeeks)
}

const find = (measured: Measured[], ...path: string[]): Measured =>
  measured.find((m) => m.path?.join("/") === path.join("/"))!

const names = (measured: Measured[]) => measured.map(({ path }) => path?.join("/")).sort()

describe("percentChange", () => {
  it("gives a whole percent exactly", () => {
    expect(percentChange(400, 500)).toBe(-20)
  })
})

describe("measure", () => {
  it.each([
    ["a", { change: 0, gap: 21, share: 0.25, mad: 22.239, noise: 22.239, impact: 5.25 }],
    ["b", { change: 0, gap: 31.5, share: 0.5, mad: 11.1195, noise: 11.1195, impact: 15.75 }],
    ["c", { change: -63, gap: -63, share: 0.25, mad: 7.413, noise: 15.7253, impact: -15.75 }],
  ])("measures section %s of example 2", (name, expected) => {
    const section = find(measureStore(example2(37)), name)

    expect(section.change).toBeCloseTo(expected.change, 3)
    expect(section.gap).toBeCloseTo(expected.gap, 3)
    expect(section.share).toBeCloseTo(expected.share, 3)
    expect(section.mad).toBeCloseTo(expected.mad, 3)
    expect(section.noise).toBeCloseTo(expected.noise, 3)
    expect(section.impact).toBeCloseTo(expected.impact, 3)
  })

  it("never takes noise under 1", () => {
    const measured = measureStore(example1(0, 0, 300))
    const clothing = find(measured, "clothing")
    const dresses = find(measured, "clothing", "dresses")

    expect(clothing.noise).toBe(1)
    expect(clothing.gap).toBeCloseTo(-100, 3)
    expect(clothing.impact).toBeCloseTo(-40, 3)
    expect(dresses.gap).toBeCloseTo(-75, 3)
    expect(dresses.impact).toBeCloseTo(-15, 3)
  })

  it("judges a section that began in week 3", () => {
    const section = find(measureStore(example4(3)), "new")

    expect(section.gap).toBeCloseTo(-100, 3)
    expect(section.mad).toBeCloseTo(0, 3)
  })

  it("does not judge a section that began in week 4", () => {
    expect(names(measureStore(example4(4)))).toEqual(["old1", "old2"])
  })

  it("does not judge a section that ended before the usual week", () => {
    const measured = measureStore(
      store(
        [["old1"], null, flat(200, 200)],
        [["old2"], null, flat(200, 200)],
        [["ended"], null, flat(100, 0).map((count, week) => (week < 8 ? count : 0))]
      )
    )

    expect(names(measured)).toEqual(["old1", "old2"])
  })

  it("does not judge a section without a rest of the store", () => {
    expect(measureStore(store([["a"], null, flat(200, 100)]))).toEqual([])
  })

  it("returns nothing when no section can be judged", () => {
    const began = flat(100, 100).map((count, week) => (week < 4 ? 0 : count))

    expect(measureStore(store([["a"], null, began], [["b"], null, began]))).toEqual([])
  })
})
