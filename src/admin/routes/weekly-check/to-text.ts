import { percentChange } from "../../../engine/measure"
import type { NewWeeklyCheck } from "../../../modules/weekly-check/service"

export type WeeklyCheckRow = NewWeeklyCheck & { id: string; created_at: string }

/** Everything the card shows, in words. An empty list is not drawn. */
export type CardText = {
  week: string | null
  late: string | null
  title: string
  details: string[]
  /** Heights in percent of the highest week. */
  bars: number[]
  facts: { name: string; value: string }[]
  categories: { name: string; current: string; usual: string }[]
  closing: string[]
}

const NINE_DAYS = 9 * 24 * 60 * 60 * 1000
const WEEKS_BEFORE = 12

const dateFormat = { day: "numeric", month: "short", year: "numeric" } as const
// A calendar date, so the browser's time zone must not move it to another day.
const calendarDate = new Intl.DateTimeFormat("en-GB", { ...dateFormat, timeZone: "UTC" })
const localDate = new Intl.DateTimeFormat("en-GB", dateFormat)
const whole = new Intl.NumberFormat("en", { maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat("en", { maximumFractionDigits: 1 })

/** Two invisible characters, so that an Arabic name does not reorder the English sentence. */
const name = (text: string) => `\u2068${text}\u2069`

/** A card with one sentence. */
export const message = (title: string): CardText => ({
  week: null,
  late: null,
  title,
  details: [],
  bars: [],
  facts: [],
  categories: [],
  closing: [],
})

export function toText(row: WeeklyCheckRow | null, now: Date): CardText {
  if (row === null) return message("Not checked yet. The first check runs within an hour.")

  const checked = new Date(row.created_at)
  const isLate = now.getTime() - checked.getTime() > NINE_DAYS
  const { title, ...rest } = result(row)
  return {
    ...message(title),
    week: `Week of ${calendarDate.format(new Date(row.week_start))}`,
    late: isLate
      ? `Last checked on ${localDate.format(checked)}. The check has not run since then.`
      : null,
    ...rest,
  }
}

function result(row: WeeklyCheckRow): Pick<CardText, "title"> & Partial<CardText> {
  switch (row.status) {
    case "finding":
      return finding(row)
    case "whole_store":
      return {
        title: `The whole store was quieter: ${storeChange(row)}`,
        // They are saved in the order of their IDs, which means nothing to the owner.
        categories: [...row.sections!]
          .sort((a, b) => b.usual - a.usual)
          .map(({ category, current, usual }) => ({
            name: name(category),
            current: whole.format(current),
            usual: whole.format(usual),
          })),
      }
    case "none":
      return { title: "No clear drop this week.", details: ["Small drops can be missed."] }
    case "not_enough_data":
      return { title: notEnoughData(row) }
  }
}

function finding(row: WeeklyCheckRow): Pick<CardText, "title"> & Partial<CardText> {
  const { path, side } = row.section!
  const usual = row.usual_count!
  const current = row.week_count!
  const [what, whatInside] = categoryWords(path)
  const [from, where] = sideWords(side)
  const above = path?.slice(0, -1).map(name).join(" › ")
  const highest = Math.max(...row.history)

  return {
    title: `${what}${from} fell ${fall(current, usual)}%`,
    details: [
      `${above ? `In ${above}. ` : ""}${lines(current)} this week, usually ${whole.format(usual)}.`,
    ],
    bars: row.history.map((count) => (100 * count) / highest),
    facts: [
      ...(row.currency === null
        ? []
        : [
            {
              name: "Value",
              value: `${money(row.week_money!, row.currency)} this week, usually ${money(row.usual_money!, row.currency)}`,
            },
          ]),
      { name: "Whole store", value: storeChange(row) },
    ],
    closing: [
      `Start by looking at ${whatInside}${where}.`,
      "This shows where sales fell, not why.",
    ],
  }
}

/** At the start of a sentence, and inside one. */
function categoryWords(path: string[] | null): [string, string] {
  if (path === null) return ["Sales", "sales"]
  const last = path.at(-1)!
  if (last === "No category") return ["Products without a category", "products without a category"]
  return [name(last), name(last)]
}

/** After "Dresses", and after "Start by looking at Dresses". */
function sideWords(side: string | null): [string, string] {
  switch (side) {
    case null:
      return ["", ""]
    case "Abroad":
      return [" from abroad", " abroad"]
    case "Unknown channel":
      return [" from an unknown channel", " in an unknown channel"]
    case "Unknown country":
      return [" from an unknown country", " in an unknown country"]
    default:
      return [` from ${name(side)}`, ` in ${name(side)}`]
  }
}

/** Never "0%", and "100%" only if nothing was sold, as in `storeChange`. */
function fall(current: number, usual: number): string {
  if (current === 0) return "100"
  return oneDecimal.format(Math.min(Math.max(-percentChange(current, usual), 0.1), 99.9))
}

function storeChange({ store_change_pct }: WeeklyCheckRow): string {
  const change = store_change_pct!
  const size = oneDecimal.format(change === -100 ? 100 : Math.abs(Math.max(change, -99.9)))
  if (size === "0") return "the same as its usual week"
  return `${size}% ${change < 0 ? "below" : "above"} its usual week`
}

function notEnoughData({ history, usual_count }: WeeklyCheckRow): string {
  if (history.length <= WEEKS_BEFORE) {
    return `Collecting history: ${Math.max(history.length - 1, 0)} of ${WEEKS_BEFORE} weeks.`
  }
  // Rounded down, because 99.75 is not enough and must not be shown as 100.
  const usual = lines(Math.floor(usual_count!))
  return `Too few sales to check: about ${usual} in a usual week. At least 100 are needed.`
}

const lines = (count: number) => `${whole.format(count)} ${count === 1 ? "line" : "lines"}`

const money = (amount: number, currency: string) =>
  `${whole.format(amount)} ${currency.toUpperCase()}`
