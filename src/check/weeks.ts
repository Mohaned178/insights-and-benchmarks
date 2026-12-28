import { DAYS, type Settings } from "./settings"

// Dates are texts such as "2026-12-21". Weeks are counted on the calendar, never in hours,
// so a clock change cannot move an order to another week.

const DAY = 24 * 60 * 60 * 1000
const CHECKED_WEEK = 12

const toMoment = (date: string) => new Date(`${date}T00:00:00Z`)
const addDays = (date: string, days: number) => new Date(toMoment(date).getTime() + days * DAY)

/** The date of a moment on the store's own calendar. */
export function dateIn(timezone: string): (moment: Date) => string {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  return (moment) => {
    const parts = format.formatToParts(moment)
    const part = (type: string) => parts.find((item) => item.type === type)!.value
    // A faulty import can leave the year 1, which is no date without the zeros.
    return `${part("year").padStart(4, "0")}-${part("month")}-${part("day")}`
  }
}

/** The first day of the last week that is over. */
export function lastFinishedWeek(now: Date, { timezone, weekStart }: Settings): string {
  const today = dateIn(timezone)(now)
  const daysIntoWeek = (toMoment(today).getUTCDay() - DAYS.indexOf(weekStart) + 7) % 7
  return addDays(today, -daysIntoWeek - 7).toISOString().slice(0, 10)
}

/** 12 is the checked week and 0 the first. Can be outside 0 to 12. */
export function weekNumber(date: string, lastWeek: string): number {
  const days = (toMoment(date).getTime() - toMoment(lastWeek).getTime()) / DAY
  return CHECKED_WEEK + Math.floor(days / 7)
}

/** The 13 weeks and one day more on each side, because the store may be in any time zone. */
export function readingRange(lastWeek: string): { from: Date; to: Date } {
  return { from: addDays(lastWeek, -CHECKED_WEEK * 7 - 1), to: addDays(lastWeek, 7 + 1) }
}
