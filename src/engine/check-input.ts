import type { EngineInput } from "./types"

export function checkInput({ weekCount, sections }: EngineInput): void {
  if (!Number.isInteger(weekCount) || weekCount < 0 || weekCount > 13) {
    throw new Error(`weekCount must be a whole number from 0 to 13, got ${weekCount}`)
  }

  const seen = new Map<string, number>()

  sections.forEach(({ path, side, weeks }, i) => {
    if (path.length === 0) {
      throw new Error(`sections[${i}].path is empty`)
    }
    if (weeks.length !== weekCount) {
      throw new Error(`sections[${i}].weeks has ${weeks.length} values, expected ${weekCount}`)
    }
    // Array.from, because forEach skips weeks that were never filled in.
    Array.from(weeks).forEach((count, week) => {
      if (!Number.isFinite(count) || count < 0) {
        throw new Error(`sections[${i}].weeks[${week}] must be a number of 0 or more, got ${count}`)
      }
    })

    const key = JSON.stringify([path, side])
    const first = seen.get(key)
    if (first !== undefined) {
      throw new Error(`sections[${i}] repeats the path and side of sections[${first}]`)
    }
    seen.set(key, i)
  })
}
