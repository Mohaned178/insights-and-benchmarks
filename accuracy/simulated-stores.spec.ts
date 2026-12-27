// The stores and the pass marks come from the design, section 10, point 3.
import { checkWeek, type Section } from "../src/engine"

const LINES_A_WEEK = 1000
const CASES = 600
const QUIET_STORES = 2500
const CHANNELS = ["web", "market"]

/** Seeded random numbers (mulberry32), so every run draws the same stores. */
const createRandom = (seed: number) => {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1)
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  const minusLog = () => -Math.log(1 - next())
  const normal = () => Math.sqrt(2 * minusLog()) * Math.cos(2 * Math.PI * next())
  const poisson = (mean: number) => {
    if (mean > 30) return Math.max(0, Math.round(mean + Math.sqrt(mean) * normal()))
    let left = next()
    let count = 0
    for (let chance = Math.exp(-mean); left > chance; chance *= mean / count) {
      left -= chance
      count++
    }
    return count
  }
  const from = (low: number, high: number) => low + (high - low) * next()
  const whole = (low: number, high: number) => low + Math.floor(next() * (high - low + 1))
  const pick = <T>(list: T[]): T => list[whole(0, list.length - 1)]

  return { minusLog, normal, poisson, from, whole, pick }
}
type Random = ReturnType<typeof createRandom>

type Part = { path: string[]; side: string; share: number }

const drawStore = (random: Random): Part[] => {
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

/** 13 weeks of counts. The parts in `stopped` sell nothing in the last one. */
const drawSections = (random: Random, parts: Part[], stopped: Part[]): Section[] => {
  const sections = parts.map(({ path, side }): Section => ({ path, side, weeks: [] }))
  for (let week = 0; week < 13; week++) {
    const storeLevel = Math.exp(0.1 * random.normal())
    parts.forEach((part, i) => {
      const mean = LINES_A_WEEK * part.share * storeLevel * Math.exp(0.06 * random.normal())
      const count = random.poisson(mean)
      sections[i].weeks.push(week === 12 && stopped.includes(part) ? 0 : count)
    })
  }
  return sections
}

const check = (sections: Section[]) => checkWeek({ week: "2026-12-21", weekCount: 13, sections })

type Name = { path: string[] | null; side: string | null }

/** Everything the name covers. A category with one category below it is the same as that one. */
const covered = (parts: Part[], { path, side }: Name): Part[] =>
  parts.filter(
    (part) =>
      (path ?? []).every((key, level) => part.path[level] === key) &&
      (side === null || part.side === side)
  )

const lines: string[] = []
const report = (what: string, count: number, cases: number) =>
  lines.push(`${what}: ${count} of ${cases} (${((100 * count) / cases).toFixed(1)}%)`)

describe("the engine on simulated stores", () => {
  afterAll(() => {
    process.stdout.write(`${lines.join("\n")}\n`)
  })

  it.each([
    ["a top category", 1, false, 0.8],
    ["a middle category", 2, false, 0.75],
    ["a lowest category", 3, false, 0.7],
    ["a lowest category in one channel", 3, true, 0.75],
  ])("names %s that stops", (what, levels, inOneChannel, mark) => {
    const random = createRandom(1)
    let cases = 0
    let found = 0
    let exact = 0

    while (cases < CASES) {
      const parts = drawStore(random)
      const path = random.pick(parts).path.slice(0, levels)
      const stopped = covered(parts, { path, side: inOneChannel ? random.pick(CHANNELS) : null })
      const share = stopped.reduce((sum, part) => sum + part.share, 0)
      if (share < 0.1 || share > 0.6) continue

      cases++
      const result = check(drawSections(random, parts, stopped))
      if (result.status !== "finding") continue
      found++
      const named = covered(parts, result)
      if (named.length === stopped.length && named.every((part) => stopped.includes(part))) exact++
    }

    report(`${what} stops, found`, found, cases)
    report(`${what} stops, exact name`, exact, cases)
    expect(exact / cases).toBeGreaterThanOrEqual(mark)
  })

  it("gives almost no alert when nothing stops", () => {
    const random = createRandom(1)
    let alerts = 0
    for (let i = 0; i < QUIET_STORES; i++) {
      if (check(drawSections(random, drawStore(random), [])).status === "finding") alerts++
    }

    report("nothing stops, alerts", alerts, QUIET_STORES)
    expect(alerts / QUIET_STORES).toBeLessThanOrEqual(0.01)
  })
})
