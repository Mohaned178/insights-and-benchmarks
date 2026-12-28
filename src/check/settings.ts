export type Settings = { timezone: string; weekStart: string }

/** In the order of Date.getUTCDay(). */
export const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]

export function readSettings(options: Record<string, unknown> = {}): Settings {
  const { timezone = "UTC", weekStart = "monday", ...unknown } = options

  // Medusa adds an option of its own, an object. A misspelled setting is a text.
  const misspelled = Object.keys(unknown).find((name) => typeof unknown[name] === "string")
  if (misspelled) {
    throw new Error(`unknown setting "${misspelled}", expected timezone or weekStart`)
  }
  if (!isTimeZone(timezone)) {
    throw new Error(
      `timezone must be an IANA name such as Africa/Cairo, got ${JSON.stringify(timezone)}`
    )
  }
  if (!DAYS.includes(weekStart as string)) {
    throw new Error(`weekStart must be one of ${DAYS.join(", ")}, got ${JSON.stringify(weekStart)}`)
  }
  return { timezone, weekStart: weekStart as string }
}

function isTimeZone(value: unknown): value is string {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value as string })
    return true
  } catch {
    return false
  }
}
