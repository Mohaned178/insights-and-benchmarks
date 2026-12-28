import { createCounter } from "../count"
import type { OrderRow } from "../read-orders"
import { dateIn } from "../weeks"

type TestOrder = Partial<Omit<OrderRow, "items" | "shipping_address">> & {
  country?: string | null
  items?: OrderRow["items"]
}

const line = (category?: string, quantity = 1, unit_price: number | null = 10): OrderRow["items"][0] => ({
  quantity,
  unit_price,
  product_id: category ? `prod_${category}` : null,
  product: category ? { id: `prod_${category}`, categories: [{ id: category }] } : undefined,
})

const order = ({ country, ...rest }: TestOrder = {}): OrderRow => ({
  id: "order_1",
  created_at: "2026-12-22T18:40:00Z",
  status: "pending",
  is_draft_order: false,
  sales_channel_id: "sc_web",
  currency_code: "eur",
  shipping_address: country === undefined ? null : { country_code: country },
  items: [line("bags")],
  ...rest,
})
const times = (count: number, options: TestOrder) => Array.from({ length: count }, () => order(options))

const PATHS: Record<string, string[]> = { dresses: ["clothing", "women", "dresses"], bags: ["bags"] }
const LONG_AGO = new Date("2025-12-22T12:00:00Z")

const count = (pages: OrderRow[][], oldest: Date | null = LONG_AGO, timezone = "UTC") => {
  const counter = createCounter({
    lastWeek: "2026-12-21",
    dateOf: dateIn(timezone),
    pathOf: ([id]) => PATHS[id] ?? ["no_category"],
  })
  for (const page of pages) counter.add(page)
  return counter.finish(oldest)
}
const sidesOf = (orders: OrderRow[]) => {
  const { split, sections } = count([orders])
  return { split, sides: sections.map(({ side }) => side).sort() }
}
/** 13 weeks with one value in the last one. */
const inWeek12 = (value: number) => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, value]

const example = [
  order({
    sales_channel_id: "sc_market",
    items: [line("dresses", 2, 20), line("dresses", 1, 30), line("bags", 1, 50)],
  }),
  order({ sales_channel_id: "sc_web", items: [line("bags", 3, 50)] }),
]

describe("createCounter", () => {
  it("counts the design's example", () => {
    const { sections, split, weekCount } = count([example])

    expect({ split, weekCount }).toEqual({ split: "channel", weekCount: 13 })
    expect(sections).toHaveLength(3)
    expect(sections).toEqual(
      expect.arrayContaining([
        { path: ["clothing", "women", "dresses"], side: "sc_market", weeks: inWeek12(2), money: inWeek12(70) },
        { path: ["bags"], side: "sc_market", weeks: inWeek12(1), money: inWeek12(50) },
        { path: ["bags"], side: "sc_web", weeks: inWeek12(1), money: inWeek12(150) },
      ])
    )
  })

  it("leaves out what is not a sale in the 13 weeks", () => {
    const { sections } = count([
      [
        order({ status: "canceled" }),
        order({ is_draft_order: true }),
        order({ items: [line("bags", 0)] }),
        order({ created_at: "2026-09-27T12:00:00Z" }),
        order({ created_at: "2026-12-28T12:00:00Z" }),
      ],
    ])

    expect(sections).toEqual([])
  })

  it("puts an order in the week of the store's own calendar", () => {
    // Monday 28 December, 00:30, in Cairo
    const orders = [order({ created_at: "2026-12-27T22:30:00Z" })]

    expect(count([orders]).sections).toHaveLength(1)
    expect(count([orders], LONG_AGO, "Africa/Cairo").sections).toEqual([])
  })

  it("gives the same result for one page and for two", () => {
    expect(count([[example[0]], [example[1]]])).toEqual(count([example]))
  })

  it("counts a line without a price or a product", () => {
    const { sections } = count([[order({ items: [line("bags", 1, null), line(undefined, 1, null)] })]])

    expect(sections).toHaveLength(2)
    expect(sections).toEqual(
      expect.arrayContaining([
        { path: ["bags"], side: null, weeks: inWeek12(1), money: inWeek12(0) },
        { path: ["no_category"], side: null, weeks: inWeek12(1), money: inWeek12(0) },
      ])
    )
  })

  it.each([
    ["one currency", [order(), order()], "eur"],
    ["one currency, written differently", [order({ currency_code: "EUR" }), order()], "eur"],
    ["two currencies", [order(), order({ currency_code: "usd" })], null],
    ["no orders", [], null],
  ])("gives the currency for %s", (_, orders, expected) => {
    expect(count([orders]).currency).toBe(expected)
  })
})

describe("the second split", () => {
  it.each<[string, OrderRow[], string | null, (string | null)[]]>([
    [
      "is the channel when two have orders",
      [
        order({ sales_channel_id: "sc_web" }),
        order({ sales_channel_id: "sc_market" }),
        order({ sales_channel_id: null }),
      ],
      "channel",
      ["sc_market", "sc_web", "unknown_channel"],
    ],
    [
      "is the country when one channel has orders",
      [
        ...times(3, { country: "eg" }),
        order({ country: "sa" }),
        order(),
        order({ country: "eg", sales_channel_id: null }),
      ],
      "country",
      ["abroad", "eg", "unknown_country"],
    ],
    [
      "takes the country with most orders, not most lines",
      [order({ country: "eg", items: Array.from({ length: 5 }, () => line("bags")) }), ...times(2, { country: "sa" })],
      "country",
      ["abroad", "sa"],
    ],
    [
      "takes the first country in the alphabet after a tie",
      [...times(2, { country: "eg" }), ...times(2, { country: "de" })],
      "country",
      ["abroad", "de"],
    ],
    ["does not exist for one country", [...times(3, { country: "eg" }), order()], null, [null]],
    [
      "is the country when no order has a channel",
      [...times(2, { country: "eg", sales_channel_id: null }), order({ country: "sa", sales_channel_id: null })],
      "country",
      ["abroad", "eg"],
    ],
    [
      "understands countries written differently",
      [
        ...times(2, { country: "EG" }),
        order({ country: "eg" }),
        order({ country: "" }),
        order({ country: "egypt" }),
      ],
      "country",
      ["abroad", "eg", "unknown_country"],
    ],
    [
      "ignores a channel used only before the 13 weeks",
      [order({ sales_channel_id: "sc_old", created_at: "2026-09-27T12:00:00Z" }), order()],
      null,
      [null],
    ],
  ])("%s", (_, orders, split, sides) => {
    expect(sidesOf(orders)).toEqual({ split, sides })
  })

  it("adds up the countries abroad", () => {
    const { sections } = count([
      [...times(3, { country: "eg" }), order({ country: "sa" }), order({ country: "de" })],
    ])

    expect(sections).toContainEqual({ path: ["bags"], side: "abroad", weeks: inWeek12(2), money: inWeek12(20) })
  })
})

describe("how many weeks the store has", () => {
  it.each([
    ["no orders", null, 0],
    ["week 12", "2026-12-21T12:00:00Z", 0],
    ["after week 12", "2026-12-28T12:00:00Z", 0],
    ["week 10", "2026-12-07T12:00:00Z", 2],
    ["week 0", "2026-09-28T12:00:00Z", 12],
    ["the week before week 0", "2026-09-27T12:00:00Z", 13],
    ["a year before", "2025-12-22T12:00:00Z", 13],
    ["the empty date of a faulty import", "0001-01-01T00:00:00Z", 13],
  ])("oldest order: %s", (_, oldest, expected) => {
    expect(count([], oldest === null ? null : new Date(oldest)).weekCount).toBe(expected)
  })

  it("gives only the weeks the store has", () => {
    const orders = [
      order({ created_at: "2026-12-07T12:00:00Z" }),
      order({ created_at: "2026-12-14T12:00:00Z" }),
      ...times(2, { created_at: "2026-12-21T12:00:00Z" }),
    ]

    expect(count([orders], new Date("2026-12-07T12:00:00Z"))).toEqual({
      weekCount: 2,
      split: null,
      sections: [{ path: ["bags"], side: null, weeks: [1, 2], money: [10, 20] }],
      currency: "eur",
    })
  })

  it("is 13 for an old store without orders in the 13 weeks", () => {
    expect(count([])).toEqual({ weekCount: 13, split: null, sections: [], currency: null })
  })
})
