import { choose } from "../choose"
import type { Measured } from "../measure"

/** Passes every limit easily, unless a test changes it. */
const section = (path: string[] | null, changes: Partial<Measured> = {}): Measured => ({
  path,
  side: null,
  weeks: [],
  change: -50,
  gap: -50,
  share: 0.4,
  mad: 1,
  noise: 1,
  impact: -20,
  ...changes,
})

const isChosen = (changes: Partial<Measured>) => choose([section(["a"], changes)]) !== null

describe("choose", () => {
  it("needs a gap of 4 times the noise", () => {
    expect(isChosen({ gap: -40, noise: 10 })).toBe(true)
    expect(isChosen({ gap: -39.9, noise: 10 })).toBe(false)
  })

  it("needs an impact of 8", () => {
    expect(isChosen({ impact: -8 })).toBe(true)
    expect(isChosen({ impact: -7.99 })).toBe(false)
  })

  it("needs the section's own count to fall", () => {
    expect(isChosen({ change: -0.1 })).toBe(true)
    expect(isChosen({ change: 0 })).toBe(false)
    expect(isChosen({ change: 5 })).toBe(false)
  })

  it("never chooses a section above 60% of the store", () => {
    expect(isChosen({ share: 0.6 })).toBe(true)
    expect(isChosen({ share: 0.61 })).toBe(false)
  })

  it("keeps a section at exactly 80% of the largest impact", () => {
    const top = section(["a"], { impact: -40 })
    const lower = section(["a", "b"], { impact: -32 })

    expect(choose([top, lower])).toEqual(lower)
  })

  it("drops a section under 80% of the largest impact", () => {
    const top = section(["a"], { impact: -40 })
    const lower = section(["a", "b"], { impact: -31.9 })

    expect(choose([top, lower])).toEqual(top)
  })

  it("does not compare with the impact of a section that fails", () => {
    const tooLarge = section(["a"], { impact: -100, share: 0.7 })
    const passing = section(["b", "c"], { impact: -20 })

    expect(choose([tooLarge, passing])).toEqual(passing)
  })

  it("gives one point for each level and one for a side", () => {
    const threeLevels = section(["a", "b", "c"])
    const twoLevelsAndSide = section(["a", "b"], { side: "web", impact: -21 })
    const oneLevelAndSide = section(["a"], { side: "web" })
    const sideAlone = section(null, { side: "web" })

    expect(choose([threeLevels, twoLevelsAndSide, oneLevelAndSide, sideAlone])).toEqual(
      twoLevelsAndSide
    )
  })

  it("takes the most points before the largest impact", () => {
    const threePoints = section(["a", "b"], { side: "web", impact: -20 })
    const twoPoints = section(["a", "b"], { impact: -22 })

    expect(choose([twoPoints, threePoints])).toEqual(threePoints)
  })

  it("settles a full tie by key, whatever the order or the language", () => {
    const tied = [section(["b"]), section(["a"]), section(["Z"])]

    expect(choose(tied)?.path).toEqual(["Z"])
    expect(choose([...tied].reverse())?.path).toEqual(["Z"])
  })

  it("returns null when there is nothing to choose", () => {
    expect(choose([])).toBeNull()
  })
})
