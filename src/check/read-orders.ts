import type { RemoteQueryFunction } from "@medusajs/framework/types"

export type Query = Pick<RemoteQueryFunction, "graph">

export type OrderRow = {
  id: string
  created_at: Date | string
  status: string
  is_draft_order: boolean
  sales_channel_id: string | null
  currency_code: string
  shipping_address: { country_code: string | null } | null
  items: {
    quantity: number
    unit_price: number | null
    product_id: string | null
    product?: Product
  }[]
}

type Product = { id: string; categories: { id: string }[] }

/**
 * Pages of the orders with from <= created_at < to. Cancelled orders and drafts are included.
 * Each page starts after the last ID of the page before, so a change while reading never
 * makes it skip or repeat an order.
 *
 * Each product is looked up once, apart from the orders. Asking for it on every line takes
 * about 1.5 times as long.
 */
export async function* readOrders(
  query: Query,
  from: Date,
  to: Date,
  pageSize = 200
): AsyncGenerator<OrderRow[]> {
  const products = new Map<string, Product | undefined>() // undefined: a deleted product
  let page: OrderRow[]
  let lastId = ""

  do {
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "created_at",
        "status",
        "is_draft_order",
        "sales_channel_id",
        "currency_code",
        "shipping_address.country_code",
        "items.quantity",
        "items.unit_price",
        "items.product_id",
      ],
      filters: { id: { $gt: lastId }, created_at: { $gte: from, $lt: to } },
      pagination: { take: pageSize, order: { id: "ASC" } },
    })
    page = data as unknown as OrderRow[]
    await addProducts(query, page, products)
    yield page
    lastId = page.at(-1)?.id ?? lastId
  } while (page.length === pageSize)
}

async function addProducts(
  query: Query,
  page: OrderRow[],
  products: Map<string, Product | undefined>
): Promise<void> {
  const items = page.flatMap((order) => order.items)

  const newIds = new Set<string>()
  for (const { product_id } of items) {
    if (product_id && !products.has(product_id)) newIds.add(product_id)
  }
  if (newIds.size > 0) {
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "categories.id"],
      filters: { id: [...newIds] },
    })
    for (const id of newIds) products.set(id, undefined)
    for (const product of data as Product[]) products.set(product.id, product)
  }

  for (const item of items) {
    if (item.product_id) item.product = products.get(item.product_id)
  }
}

/** Of the orders that are not cancelled and not drafts. */
export async function oldestOrderDate(query: Query): Promise<Date | null> {
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "created_at"],
    filters: { status: { $ne: "canceled" }, is_draft_order: false },
    pagination: { take: 1, order: { created_at: "ASC" } },
  })
  return data.length === 0 ? null : new Date(data[0].created_at)
}
