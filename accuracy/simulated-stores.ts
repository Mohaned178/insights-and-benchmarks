// The simulated stores of the design, section 10, point 3.
import { checkWeek, type Section } from "../src/engine"

// Jest makes every use of a global slow, and these are used millions of times.
const { cos, exp, floor, imul, log, max, PI, round, sqrt } = Math

const LINES_A_WEEK = 1000
export const CASES = 600
export const QUIET_STORES = 2500
export const CHANNELS = ["web", "market"]

/** Seeded random numbers (mulberry32), so every run draws the same stores. */
export const createRandom = (seed: number) => {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = imul(seed ^ (seed >>> 15), seed | 1)
    t = (t + imul(t ^ (t >>> 7), t | 61)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  const minusLog = () => -log(1 - next())
  const normal = () => sqrt(2 * minusLog()) * cos(2 * PI * next())
  const poisson = (mean: number) => {
    if (mean > 30) return max(0, round(mean + sqrt(mean) * normal()))
    let left = next()
    let count = 0
    for (let chance = exp(-mean); left > chance; chance *= mean / count) {
      left -= chance
      count++
    }
    return count
  }
  const from = (low: number, high: number) => low + (high - low) * next()
  const whole = (low: number, high: number) => low + floor(next() * (high - low + 1))
  const pick = <T>(list: T[]): T => list[whole(0, list.length - 1)]

  return { minusLog, normal, poisson, from, whole, pick }
}
type Random = ReturnType<typeof createRandom>

type Part = { path: string[]; side: string; share: number }

export const drawStore = (random: Random): Part[] => {
  const lowest: { path: string[]; size: number }[] = []
  for (let top = random.whole(3, 5); top > 0; top--) {
    for (let middle = random.whole(1, 3); middle > 0; middle--) {
      for (let low = random.whole(1, 3); low > 0; low--) {
        const path = [`t${top}`, `t${top}m${middle}`, `t${top}m${middle}l${low}`]
        lowest.push({ path, size: random.minusLog() + random.minusLog() })
      }
    }
  }
  const total = lowest.reduce((sum, { size }) => sum + size, 0)
  const web = random.from(0.5, 0.9)
  return lowest.flatMap(({ path, size }) => [
    { path, side: "web", share: (size / total) * web },
    { path, side: "market", share: (size / total) * (1 - web) },
  ])
}

/** 13 weeks of counts. In the last one, the parts in `fallen` sell only what `left` keeps. */
export const drawSections = (
  random: Random,
  parts: Part[],
  fallen: Part[],
  linesAWeek = LINES_A_WEEK,
  left: (count: number) => number = () => 0
): Section[] => {
  const sections = parts.map(({ path, side }): Section => ({ path, side, weeks: [] }))
  for (let week = 0; week < 13; week++) {
    const storeLevel = exp(0.1 * random.normal())
    parts.forEach((part, i) => {
      const mean = linesAWeek * part.share * storeLevel * exp(0.06 * random.normal())
      const count = random.poisson(mean)
      sections[i].weeks.push(week === 12 && fallen.includes(part) ? left(count) : count)
    })
  }
  return sections
}

export const check = (sections: Section[]) => checkWeek({ week: "2026-12-21", weekCount: 13, sections })

type Name = { path: string[] | null; side: string | null }

/** Everything the name covers. A category with one category below it is the same as that one. */
export const covered = (parts: Part[], { path, side }: Name): Part[] =>
  parts.filter(
    (part) =>
      (path ?? []).every((key, level) => part.path[level] === key) &&
      (side === null || part.side === side)
  )
