import type { EngineInput } from "../types"

/** The same count in weeks 0 to 11, then the last week. */
export const flat = (n: number, last: number): number[] => [...Array(12).fill(n), last]

export const store = (
  ...sections: [path: string[], side: string | null, weeks: number[]][]
): EngineInput => ({
  week: "2026-12-21",
  weekCount: 13,
  sections: sections.map(([path, side, weeks]) => ({ path, side, weeks })),
})

export const example1 = (dresses: number, shirts: number, home: number): EngineInput =>
  store(
    [["clothing", "dresses"], null, flat(100, dresses)],
    [["clothing", "shirts"], null, flat(100, shirts)],
    [["home"], null, flat(300, home)]
  )

export const example2 = (c: number): EngineInput =>
  store(
    [["a"], null, [80, 120, 90, 110, 80, 120, 90, 110, 80, 120, 90, 110, 100]],
    [["b"], null, flat(200, 200)],
    [["c"], null, flat(100, c)]
  )

/** A count that is not given stays at its usual number. */
export const example3 = ({
  dressesWeb = 60,
  dressesMarket = 90,
  shirtsWeb = 30,
  shirtsMarket = 20,
  homeWeb = 210,
  homeMarket = 90,
}: {
  dressesWeb?: number
  dressesMarket?: number
  shirtsWeb?: number
  shirtsMarket?: number
  homeWeb?: number
  homeMarket?: number
}): EngineInput =>
  store(
    [["clothing", "dresses"], "web", flat(60, dressesWeb)],
    [["clothing", "dresses"], "market", flat(90, dressesMarket)],
    [["clothing", "shirts"], "web", flat(30, shirtsWeb)],
    [["clothing", "shirts"], "market", flat(20, shirtsMarket)],
    [["home"], "web", flat(210, homeWeb)],
    [["home"], "market", flat(90, homeMarket)]
  )

/** "new" sells nothing before `firstWeek`, 100 a week from then on, and 0 in week 12. */
export const example4 = (firstWeek: number): EngineInput =>
  store(
    [["old1"], null, flat(200, 200)],
    [["old2"], null, flat(200, 200)],
    [["new"], null, flat(100, 0).map((count, week) => (week < firstWeek ? 0 : count))]
  )
