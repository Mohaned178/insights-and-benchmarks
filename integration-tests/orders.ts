import type { IOrderModuleService, MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

export type TestOrder = {
  date: string
  channel?: string
  country?: string
  currency?: string
  status?: string
  draft?: boolean
  lines: { product?: string; quantity?: number; price?: number }[]
}

/** Medusa has no way to create an order with an old date, so the date is set in the database. */
export async function createOrders(
  container: MedusaContainer,
  db: any,
  orders: TestOrder[]
): Promise<string[]> {
  const orderModule: IOrderModuleService = container.resolve(Modules.ORDER)
  const ids: string[] = []

  for (let start = 0; start < orders.length; start += 100) {
    const created = await orderModule.createOrders(
      orders.slice(start, start + 100).map((order, i) => ({
        email: "buyer@example.com",
        currency_code: order.currency ?? "eur",
        sales_channel_id: order.channel,
        status: order.status ?? "pending",
        is_draft_order: order.draft ?? false,
        shipping_address: { last_name: "Hassan", country_code: order.country },
        items: order.lines.map(({ product, quantity = 1, price = 10 }) => ({
          title: "Red dress",
          product_id: product,
          quantity,
          unit_price: price,
        })),
        metadata: { position: start + i }, // they may come back in another order
      }))
    )
    for (const { id, metadata } of created) ids[metadata!.position as number] = id
  }

  await db.raw(
    `update "order" set created_at = dates.created_at
     from (select unnest(?::text[]) as id, unnest(?::timestamptz[]) as created_at) as dates
     where "order".id = dates.id`,
    [ids, orders.map(({ date }) => date)]
  )
  return ids
}

/** For large stores, where createOrders takes minutes: copies the rows of one order made by Medusa. */
export async function copyOrders(
  container: MedusaContainer,
  db: any,
  orders: TestOrder[]
): Promise<void> {
  const [template] = await createOrders(container, db, [
    { date: "2000-01-01T00:00:00Z", country: "eg", lines: [{}] },
  ])
  const number = (value: number) => ({ value: String(value), precision: 20 })
  const addresses: object[] = []
  const rows: object[] = []
  const lineItems: object[] = []
  const items: object[] = []

  orders.forEach((order, i) => {
    const id = `order_copy_${i}`
    const address = `ordaddr_copy_${i}`
    addresses.push({ id: address, country_code: order.country ?? null })
    rows.push({
      id,
      display_id: i + 1000,
      created_at: order.date,
      status: order.status ?? "pending",
      is_draft_order: order.draft ?? false,
      currency_code: order.currency ?? "eur",
      sales_channel_id: order.channel ?? null,
      shipping_address_id: address,
    })
    order.lines.forEach(({ product = null, quantity = 1, price = 10 }, k) => {
      const item = `ordli_copy_${i}_${k}`
      lineItems.push({
        id: item,
        product_id: product,
        unit_price: price,
        raw_unit_price: number(price),
      })
      items.push({
        id: `orditem_copy_${i}_${k}`,
        order_id: id,
        item_id: item,
        quantity,
        raw_quantity: number(quantity),
      })
    })
  })

  const copy = (table: string, changes: object[]) =>
    db.raw(
      `insert into "${table}"
       select copy.* from (select * from "${table}" limit 1) as original,
         jsonb_array_elements(?::jsonb) as changes,
         jsonb_populate_record(original::"${table}", changes) as copy`,
      [JSON.stringify(changes)]
    )
  await copy("order_address", addresses)
  await copy("order", rows)
  await copy("order_line_item", lineItems)
  await copy("order_item", items)
  await db.raw(`delete from "order" where id = ?`, [template])
}
