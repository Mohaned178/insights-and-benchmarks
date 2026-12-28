import type { Section } from "../engine"
import type { OrderRow } from "./read-orders"
import { weekNumber } from "./weeks"

export const UNKNOWN_CHANNEL = "unknown_channel"
export const UNKNOWN_COUNTRY = "unknown_country"
export const ABROAD = "abroad"

const WEEKS = 13

export type Counted = {
  weekCount: number
  split: "channel" | "country" | null
  sections: (Section & { money: number[] })[]
  /** null if the orders use several, or there are no orders. */
  currency: string | null
}

type Numbers = { weeks: number[]; money: number[] }
type Group = Numbers & { path: string[]; channel: string | null; country: string | null }

const noNumbers = (): Numbers => ({
  weeks: new Array(WEEKS).fill(0),
  money: new Array(WEEKS).fill(0),
})

export function createCounter({
  lastWeek,
  dateOf,
  pathOf,
}: {
  lastWeek: string
  dateOf: (moment: Date) => string
  pathOf: (categoryIds: string[]) => string[]
}): { add(orders: OrderRow[]): void; finish(oldestOrder: Date | null): Counted } {
  // The split is only known at the end, so both the channel and the country are kept.
  const groups = new Map<string, Group>()
  const channels = new Set<string>()
  const ordersPerCountry = new Map<string, number>()
  const currencies = new Set<string>()

  const weekOf = (moment: Date) => weekNumber(dateOf(moment), lastWeek)

  function add(orders: OrderRow[]): void {
    for (const order of orders) {
      const week = weekOf(new Date(order.created_at))
      if (order.status === "canceled" || order.is_draft_order || week < 0 || week >= WEEKS) continue

      const channel = order.sales_channel_id
      const country = order.shipping_address?.country_code?.toLowerCase() || null
      if (channel) channels.add(channel)
      if (country) ordersPerCountry.set(country, (ordersPerCountry.get(country) ?? 0) + 1)
      currencies.add(order.currency_code.toLowerCase())

      for (const { quantity, unit_price, product } of order.items) {
        if (quantity <= 0) continue
        const path = pathOf(product?.categories.map(({ id }) => id) ?? [])
        const key = JSON.stringify([path, channel, country])
        const group = groups.get(key) ?? { path, channel, country, ...noNumbers() }
        groups.set(key, group)
        group.weeks[week] += 1
        group.money[week] += quantity * (unit_price ?? 0)
      }
    }
  }

  function finish(oldestOrder: Date | null): Counted {
    // The oldest order's week may be incomplete, so the store's weeks start after it.
    const weekCount = oldestOrder
      ? Math.min(Math.max(WEEKS - 1 - weekOf(oldestOrder), 0), WEEKS)
      : 0
    const split = channels.size > 1 ? "channel" : ordersPerCountry.size > 1 ? "country" : null
    const [mainCountry] = [...ordersPerCountry.keys()].sort(
      (a, b) => ordersPerCountry.get(b)! - ordersPerCountry.get(a)! || (a < b ? -1 : 1)
    )

    const sideOf = ({ channel, country }: Group): string | null => {
      if (split === "channel") return channel ?? UNKNOWN_CHANNEL
      if (split === null) return null
      if (country === null) return UNKNOWN_COUNTRY
      return country === mainCountry ? country : ABROAD
    }

    const sections = new Map<string, Counted["sections"][0]>()
    for (const group of groups.values()) {
      const { path } = group
      const side = sideOf(group)
      const key = JSON.stringify([path, side])
      const section = sections.get(key) ?? { path, side, ...noNumbers() }
      sections.set(key, section)
      group.weeks.forEach((lines, week) => (section.weeks[week] += lines))
      group.money.forEach((money, week) => (section.money[week] += money))
    }

    return {
      weekCount,
      split,
      sections: [...sections.values()].map(({ path, side, weeks, money }) => ({
        path,
        side,
        weeks: weeks.slice(WEEKS - weekCount),
        money: money.slice(WEEKS - weekCount),
      })),
      currency: currencies.size === 1 ? [...currencies][0] : null,
    }
  }

  return { add, finish }
}
