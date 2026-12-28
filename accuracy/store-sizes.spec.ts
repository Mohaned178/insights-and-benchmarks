// Measures how much the size of a store matters, and compares it with the table in the README.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  CASES,
  CHANNELS,
  check,
  covered,
  createRandom,
  drawSections,
  drawStore,
  QUIET_STORES,
} from "./simulated-stores"

const README = readFileSync(join(__dirname, "../README.md"), "utf8")

/** How many category levels the falling part has, and whether it falls in one channel only. */
const KINDS: [levels: number, inOneChannel: boolean][] = [
  [1, false],
  [2, false],
  [3, false],
  [3, true],
]

/** The share of the falls that are found, from the worst kind of part to the best. */
const findFalls = (linesAWeek: number, left: number): string => {
  const chance = createRandom(99) // apart from the stores, so that every fall gets the same ones
  const keep = (count: number) => {
    let kept = 0
    if (left > 0) for (let line = 0; line < count; line++) if (chance.from(0, 1) < left) kept++
    return kept
  }

  const found = KINDS.map(([levels, inOneChannel]) => {
    const random = createRandom(1)
    let cases = 0
    let findings = 0
    while (cases < CASES) {
      const parts = drawStore(random)
      const path = random.pick(parts).path.slice(0, levels)
      const fallen = covered(parts, { path, side: inOneChannel ? random.pick(CHANNELS) : null })
      const share = fallen.reduce((sum, part) => sum + part.share, 0)
      if (share < 0.1 || share > 0.6) continue

      cases++
      const sections = drawSections(random, parts, fallen, linesAWeek, keep)
      if (check(sections).status === "finding") findings++
    }
    return Math.round((100 * findings) / cases)
  })
  const [worst, best] = [Math.min(...found), Math.max(...found)]
  return worst === best ? `${best}%` : `${worst}–${best}%`
}

const falseAlerts = (linesAWeek: number): string => {
  const random = createRandom(1)
  let alerts = 0
  for (let i = 0; i < QUIET_STORES; i++) {
    const sections = drawSections(random, drawStore(random), [], linesAWeek)
    if (check(sections).status === "finding") alerts++
  }
  return `${((100 * alerts) / QUIET_STORES).toFixed(1)}%`
}

jest.setTimeout(120_000)

it.each([200, 300, 500, 1000, 8000])("the README is right about %d lines a week", (lines) => {
  const measured = [
    lines.toLocaleString("en"),
    findFalls(lines, 0),
    findFalls(lines, 0.2),
    findFalls(lines, 0.5),
    falseAlerts(lines),
  ]

  expect(README).toContain(`| ${measured.join(" | ")} |`)
})
