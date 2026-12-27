import type { Measured } from "./measure"

/** Decimal rounding can turn an impact of exactly -8 into -7.999999999999999. */
const ROUNDING = 1e-9

/** How specific a section is: one for each category level, one for a side. */
const points = ({ path, side }: Measured): number => (path?.length ?? 0) + (side === null ? 0 : 1)

const key = ({ path, side }: Measured): string => `${path?.join("/") ?? ""}|${side ?? ""}`

const passes = ({ change, gap, share, noise, impact }: Measured): boolean =>
  gap / noise <= -4 && impact <= -8 + ROUNDING && change < 0 && share <= 0.6

export function choose(measured: Measured[]): Measured | null {
  const passing = measured.filter(passes)
  const largest = Math.min(...passing.map(({ impact }) => impact))

  const [chosen] = passing
    .filter(({ impact }) => impact <= 0.8 * largest + ROUNDING)
    .sort((a, b) => points(b) - points(a) || a.impact - b.impact || (key(a) < key(b) ? -1 : 1))

  return chosen ?? null
}
