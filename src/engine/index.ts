import { buildCandidates } from "./candidates"
import { checkInput } from "./check-input"
import { choose } from "./choose"
import { CHECKED_WEEK, measure, percentChange, usualWeek } from "./measure"
import type { EngineInput, EngineResult } from "./types"

export type { EngineInput, EngineResult, Section } from "./types"

export const ENGINE_VERSION = "1"

const usualAndCurrent = (weeks: number[]) => ({
  usual: usualWeek(weeks, CHECKED_WEEK),
  current: weeks[CHECKED_WEEK],
})

export function checkWeek(input: EngineInput): EngineResult {
  checkInput(input)

  const { week, weekCount, sections } = input
  const about = { week, engineVersion: ENGINE_VERSION }
  const storeWeeks = Array.from({ length: weekCount }, (_, i) =>
    sections.reduce((total, { weeks }) => total + weeks[i], 0)
  )

  if (weekCount < 13) {
    return { ...about, status: "not_enough_data", weeks: storeWeeks, usual: null }
  }
  const store = usualAndCurrent(storeWeeks)
  if (store.usual < 100) {
    return { ...about, status: "not_enough_data", weeks: storeWeeks, usual: store.usual }
  }

  const storeChangePct = percentChange(store.current, store.usual)
  const candidates = buildCandidates(sections)
  const chosen = choose(measure(candidates, storeWeeks))

  if (chosen) {
    const { path, side, weeks } = chosen
    return { ...about, status: "finding", path, side, weeks, ...usualAndCurrent(weeks), storeChangePct }
  }

  const numbers = { weeks: storeWeeks, ...store, storeChangePct }
  if (storeChangePct > -20) {
    return { ...about, status: "none", ...numbers }
  }

  const categories = candidates
    .flatMap(({ path, side, weeks }) =>
      path?.length === 1 && side === null
        ? [{ category: path[0], ...usualAndCurrent(weeks) }]
        : []
    )
    .sort((a, b) => (a.category < b.category ? -1 : 1))
  return { ...about, status: "whole_store", categories, ...numbers }
}
