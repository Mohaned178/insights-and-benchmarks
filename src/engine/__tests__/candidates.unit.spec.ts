import { buildCandidates } from "../candidates"
import { example1, flat } from "./stores"

describe("buildCandidates", () => {
  it("adds up every level, side and pair", () => {
    const candidates = buildCandidates([
      { path: ["clothing", "women", "dresses"], side: "web", weeks: [10, 1] },
      { path: ["clothing", "women"], side: "web", weeks: [20, 2] },
      { path: ["clothing", "women", "dresses"], side: "market", weeks: [30, 3] },
      { path: ["bags"], side: "web", weeks: [40, 4] },
    ])

    expect(candidates).toHaveLength(13)
    expect(candidates).toEqual(
      expect.arrayContaining([
        { path: ["clothing"], side: null, weeks: [60, 6] },
        { path: ["clothing"], side: "web", weeks: [30, 3] },
        { path: ["clothing"], side: "market", weeks: [30, 3] },
        { path: ["clothing", "women"], side: null, weeks: [60, 6] },
        { path: ["clothing", "women"], side: "web", weeks: [30, 3] },
        { path: ["clothing", "women"], side: "market", weeks: [30, 3] },
        { path: ["clothing", "women", "dresses"], side: null, weeks: [40, 4] },
        { path: ["clothing", "women", "dresses"], side: "web", weeks: [10, 1] },
        { path: ["clothing", "women", "dresses"], side: "market", weeks: [30, 3] },
        { path: ["bags"], side: null, weeks: [40, 4] },
        { path: ["bags"], side: "web", weeks: [40, 4] },
        { path: null, side: "web", weeks: [70, 7] },
        { path: null, side: "market", weeks: [30, 3] },
      ])
    )
  })

  it("has only categories without a second split", () => {
    const candidates = buildCandidates(example1(100, 100, 300).sections)

    expect(candidates).toHaveLength(4)
    expect(candidates).toEqual(
      expect.arrayContaining([
        { path: ["clothing"], side: null, weeks: flat(200, 200) },
        { path: ["clothing", "dresses"], side: null, weeks: flat(100, 100) },
        { path: ["clothing", "shirts"], side: null, weeks: flat(100, 100) },
        { path: ["home"], side: null, weeks: flat(300, 300) },
      ])
    )
  })
})
