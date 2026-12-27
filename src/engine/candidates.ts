import type { Section } from "./types"

/** `path` runs from the top category down to this one. It is null for a side on its own. */
export type Candidate = { path: string[] | null; side: string | null; weeks: number[] }

export function buildCandidates(sections: Section[]): Candidate[] {
  const candidates = new Map<string, Candidate>()

  const add = (path: string[] | null, side: string | null, weeks: number[]) => {
    const key = JSON.stringify([path, side])
    const candidate = candidates.get(key)
    if (candidate) {
      weeks.forEach((count, week) => (candidate.weeks[week] += count))
    } else {
      candidates.set(key, { path, side, weeks: [...weeks] })
    }
  }

  for (const { path, side, weeks } of sections) {
    const levels = path.map((_, i) => path.slice(0, i + 1))

    levels.forEach((level) => add(level, null, weeks))
    if (side !== null) {
      add(null, side, weeks)
      levels.forEach((level) => add(level, side, weeks))
    }
  }

  return [...candidates.values()]
}
