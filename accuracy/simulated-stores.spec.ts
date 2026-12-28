// The stores and the pass marks come from the design, section 10, point 3.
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
