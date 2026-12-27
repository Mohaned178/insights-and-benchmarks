import type { Candidate } from "./candidates"

export type Measured = Candidate & {
  change: number
  gap: number
  share: number
  mad: number
  noise: number
  impact: number
}

export const CHECKED_WEEK = 12
const EARLIER_WEEKS = [4, 5, 6, 7, 8, 9, 10, 11]

/** The order matters: (count / usual - 1) * 100 gives -19.999999999999996 for 500 to 400. */
export const percentChange = (count: number, usual: number): number =>
  (100 * (count - usual)) / usual

/** The average of the 4 weeks before `week`. */
export const usualWeek = (weeks: number[], week: number): number =>
  (weeks[week - 4] + weeks[week - 3] + weeks[week - 2] + weeks[week - 1]) / 4

const changeAt = (weeks: number[], week: number): number =>
  percentChange(weeks[week], usualWeek(weeks, week))

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const half = sorted.length / 2
  return (sorted[Math.ceil(half) - 1] + sorted[Math.floor(half)]) / 2
}

/** Leaves out every candidate that cannot be judged. */
export function measure(candidates: Candidate[], storeWeeks: number[]): Measured[] {
  const judged = candidates.flatMap((candidate) => {
    const { weeks } = candidate
    const rest = storeWeeks.map((count, week) => count - weeks[week])
    const canBeJudged = [...EARLIER_WEEKS, CHECKED_WEEK].every(
      (week) => usualWeek(weeks, week) > 0 && usualWeek(rest, week) > 0
    )
    if (!canBeJudged) return []

    const gapAt = (week: number) => changeAt(weeks, week) - changeAt(rest, week)
    const earlierGaps = EARLIER_WEEKS.map(gapAt)
    const middle = median(earlierGaps)
    const gap = gapAt(CHECKED_WEEK)
    const share = usualWeek(weeks, CHECKED_WEEK) / usualWeek(storeWeeks, CHECKED_WEEK)

    return {
      ...candidate,
      change: changeAt(weeks, CHECKED_WEEK),
      gap,
      share,
      mad: 1.4826 * median(earlierGaps.map((earlier) => Math.abs(earlier - middle))),
      impact: gap * share,
    }
  })

  const pool = median(judged.map(({ mad, share }) => mad * Math.sqrt(share)))

  return judged.map((candidate) => ({
    ...candidate,
    noise: Math.max(candidate.mad, pool / Math.sqrt(candidate.share), 1),
  }))
}
