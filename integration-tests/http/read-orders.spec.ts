import type { IOrderModuleService, IProductModuleService } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { oldestOrderDate, readOrders, type OrderRow, type Query } from "../../src/check/read-orders"
import { createOrders, type TestOrder } from "../orders"

const FROM = new Date("2026-09-27T00:00:00Z")
const TO = new Date("2026-12-29T00:00:00Z")

medusaIntegrationTestRunner({
  testSuite: ({ dbConnection, getContainer }) => {
    const query = (): Query => getContainer().resolve(ContainerRegistrationKeys.QUERY)
    const orderModule = (): IOrderModuleService => getContainer().resolve(Modules.ORDER)
    const create = (orders: TestOrder[]) => createOrders(getContainer(), dbConnection, orders)

    const readAll = async (pageSize?: number, afterFirstPage?: (page: OrderRow[]) => unknown) => {
      const pages: OrderRow[][] = []
      for await (const page of readOrders(query(), FROM, TO, pageSize)) {
        pages.push(page)
        if (pages.length === 1) await afterFirstPage?.(page)
      }
      return pages
    }
    const idsOf = (pages: OrderRow[][]) => pages.flat().map(({ id }) => id).sort()

    const fiveOrders = (): TestOrder[] =>
      [5, 1, 4, 2, 3].map((day) => ({ date: `2026-10-0${day}T12:00:00Z`, lines: [{}] }))

    describe("readOrders", () => {
      it("reads each order once, in pages", async () => {
        const ids = await create(fiveOrders())

        const pages = await readAll(2)

        expect(pages.map((page) => page.length)).toEqual([2, 2, 1])
        expect(idsOf(pages)).toEqual([...ids].sort())
      })

      it("reads only the orders in the range", async () => {
        const [, first, last] = await create(
          [
            "2026-09-26T23:59:59.999Z",
            "2026-09-27T00:00:00.000Z",
            "2026-12-28T23:59:59.999Z",
            "2026-12-29T00:00:00.000Z",
          ].map((date) => ({ date, lines: [{}] }))
        )

        expect(idsOf(await readAll())).toEqual([first, last].sort())
      })

      it("skips no order when one is cancelled while reading", async () => {
        const ids = await create(fiveOrders())

        const pages = await readAll(2, ([order]) => orderModule().cancel(order.id))

        expect(idsOf(pages)).toEqual([...ids].sort())
      })

      it("reads an edited order as it is now", async () => {
        const [id] = await create([
          { date: "2026-10-01T12:00:00Z", lines: [{ quantity: 3 }, { quantity: 1 }] },
        ])
        const { items } = await orderModule().retrieveOrder(id, { relations: ["items"] })
        const a = items!.find(({ quantity }) => Number(quantity) === 3)!
        const b = items!.find(({ quantity }) => Number(quantity) === 1)!
        const change = await orderModule().createOrderChange({
          order_id: id,
          actions: [
            { action: "ITEM_UPDATE", details: { reference_id: a.id, quantity: 1, unit_price: 8 } },
            { action: "ITEM_UPDATE", details: { reference_id: b.id, quantity: 0 } },
          ],
        })
        await orderModule().confirmOrderChange(change.id)

        const [[order]] = await readAll()
        const left = order.items.filter(({ quantity }) => quantity > 0)

        expect(left).toEqual([expect.objectContaining({ quantity: 1, unit_price: 8 })])
      })

      it("reads the categories of each product", async () => {
        const productModule: IProductModuleService = getContainer().resolve(Modules.PRODUCT)
        const [shoes, sale] = await productModule.createProductCategories([
          { name: "Shoes" },
          { name: "Sale" },
        ])
        const [boot, deleted] = await productModule.createProducts([
          { title: "Boot", category_ids: [shoes.id, sale.id] },
          { title: "Deleted", category_ids: [shoes.id] },
        ])
        await create([
          {
            date: "2026-10-01T12:00:00Z",
            lines: [
              { product: boot.id, quantity: 1 },
              { product: deleted.id, quantity: 2 },
              { quantity: 3 },
            ],
          },
        ])
        await productModule.softDeleteProducts([deleted.id])

        const [[order]] = await readAll()
        const categoriesOf = (line: number) =>
          order.items
            .find(({ quantity }) => quantity === line)!
            .product?.categories.map(({ id }) => id)
            .sort()

        expect(categoriesOf(1)).toEqual([shoes.id, sale.id].sort())
        expect(categoriesOf(2)).toBeUndefined()
        expect(categoriesOf(3)).toBeUndefined()
      })

      it("gives empty lists for a product without categories and an order without lines", async () => {
        const productModule: IProductModuleService = getContainer().resolve(Modules.PRODUCT)
        const [boot] = await productModule.createProducts([{ title: "Boot" }])
        const [withLine, withoutLines] = await create([
          { date: "2026-10-01T12:00:00Z", lines: [{ product: boot.id }] },
          { date: "2026-10-02T12:00:00Z", lines: [] },
        ])

        const orders = (await readAll()).flat()
        const itemsOf = (order: string) => orders.find(({ id }) => id === order)!.items

        expect(itemsOf(withLine)[0].product!.categories).toEqual([])
        expect(itemsOf(withoutLines)).toEqual([])
      })

      it("looks each product up only once", async () => {
        const productModule: IProductModuleService = getContainer().resolve(Modules.PRODUCT)
        const [boot, deleted] = await productModule.createProducts([
          { title: "Boot" },
          { title: "Deleted" },
        ])
        await create(
          [1, 2, 3].map((day) => ({
            date: `2026-10-0${day}T12:00:00Z`,
            lines: [{ product: boot.id }, { product: deleted.id }, {}],
          }))
        )
        await productModule.softDeleteProducts([deleted.id])
        const lookups: unknown[] = []
        const recording = {
          graph: (request: any) => {
            if (request.entity === "product") lookups.push(...request.filters.id)
            return query().graph(request)
          },
        } as Query

        for await (const _ of readOrders(recording, FROM, TO, 1)) {
        }

        expect(lookups.sort()).toEqual([boot.id, deleted.id].sort())
      })

      it("reads nothing about the customer or the product's name", async () => {
        await create([{ date: "2026-10-01T12:00:00Z", country: "eg", lines: [{}] }])

        const pages = await readAll()

        expect(pages[0][0].shipping_address!.country_code).toBe("eg")
        expect(JSON.stringify(pages)).not.toMatch(/buyer@example\.com|Hassan|Red dress/)
      })
    })

    describe("oldestOrderDate", () => {
      it("skips cancelled orders and drafts", async () => {
        expect(await oldestOrderDate(query())).toBeNull()

        await create([
          { date: "2026-01-04T12:00:00Z", lines: [{}] },
          { date: "2026-01-03T12:00:00Z", lines: [{}] },
          { date: "2026-01-02T12:00:00Z", status: "draft", draft: true, lines: [{}] },
          { date: "2026-01-01T12:00:00Z", status: "canceled", lines: [{}] },
        ])

        expect(await oldestOrderDate(query())).toEqual(new Date("2026-01-03T12:00:00Z"))
      })
    })
  },
})
