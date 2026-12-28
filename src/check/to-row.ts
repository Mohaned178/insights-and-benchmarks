import type { EngineResult } from "../engine"
import { CHECKED_WEEK, usualWeek } from "../engine/measure"
import type { NewWeeklyCheck } from "../modules/weekly-check/service"
import { NO_CATEGORY } from "./categories"
import { ABROAD, UNKNOWN_CHANNEL, UNKNOWN_COUNTRY, type Counted } from "./count"

type NameOf = { category(id: string): string; channel(id: string): string }

const FIXED_NAMES: Record<string, string> = {
  [NO_CATEGORY]: "No category",
  [UNKNOWN_CHANNEL]: "Unknown channel",
  [UNKNOWN_COUNTRY]: "Unknown country",
  [ABROAD]: "Abroad",
}
const countryNames = new Intl.DisplayNames("en", { type: "region" })

/** The engine's result with names in place of IDs, and with the money of what it reports. */
export function toRow(result: EngineResult, counted: Counted, nameOf: NameOf): NewWeeklyCheck {
  const { status, weeks } = result
  const { path, side } = status === "finding" ? result : { path: null, side: null }

  const categoryName = (id: string) => FIXED_NAMES[id] ?? nameOf.category(id)
  const sideName = (id: string) =>
    FIXED_NAMES[id] ?? (counted.split === "channel" ? nameOf.channel(id) : countryName(id))

  return {
    week_start: result.week,
    status,
    section:
      status === "finding"
        ? { path: path && path.map(categoryName), side: side && sideName(side) }
        : null,
    usual_count: result.usual,
    week_count: weeks.at(-1) ?? null,
    store_change_pct: status === "not_enough_data" ? null : result.storeChangePct,
    ...moneyOf(counted, path ?? [], side),
    currency: counted.currency,
    history: weeks,
    sections:
      status === "whole_store"
        ? result.categories.map((numbers) => ({ ...numbers, category: categoryName(numbers.category) }))
        : null,
    engine_version: result.engineVersion,
  }
}

/** Of a category with everything below it, of one side, or of the store. */
function moneyOf({ sections, currency, weekCount }: Counted, path: string[], side: string | null) {
  if (currency === null || weekCount === 0) return { usual_money: null, week_money: null }

  const money: number[] = new Array(weekCount).fill(0)
  for (const section of sections) {
    const isPart =
      path.every((id, level) => section.path[level] === id) && (side === null || section.side === side)
    if (isPart) section.money.forEach((amount, week) => (money[week] += amount))
  }
  return {
    usual_money: weekCount > CHECKED_WEEK ? usualWeek(money, CHECKED_WEEK) : null,
    week_money: money[weekCount - 1],
  }
}

/** Imported orders can hold any text as a country. */
function countryName(code: string): string {
  return /^[a-z]{2}$/.test(code) ? countryNames.of(code.toUpperCase())! : code
}
