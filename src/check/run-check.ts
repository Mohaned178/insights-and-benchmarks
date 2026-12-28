import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { checkWeek } from "../engine"
import { WEEKLY_CHECK_MODULE } from "../modules/weekly-check"
import type WeeklyCheckService from "../modules/weekly-check/service"
import { categoryPaths, type Category } from "./categories"
import { createCounter } from "./count"
import { oldestOrderDate, readOrders, type Query } from "./read-orders"
import { toRow } from "./to-row"
import { dateIn, lastFinishedWeek, readingRange } from "./weeks"

/** Checks the last finished week and saves one row, unless that week already has one. */
export async function runCheck(container: MedusaContainer, now: Date): Promise<void> {
  const service: WeeklyCheckService = container.resolve(WEEKLY_CHECK_MODULE)
  const week = lastFinishedWeek(now, service.settings)

  try {
    if (await service.hasWeek(week)) return
    await checkAndSave(service, container.resolve(ContainerRegistrationKeys.QUERY), week)
  } catch (error) {
    throw withoutDetails(error, week)
  }
}

async function checkAndSave(service: WeeklyCheckService, query: Query, week: string) {
  const { data } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "rank", "parent_category_id"],
  })
  const categories = data as Category[]
  const counter = createCounter({
    lastWeek: week,
    dateOf: dateIn(service.settings.timezone),
    pathOf: categoryPaths(categories),
  })
  const { from, to } = readingRange(week)
  for await (const page of readOrders(query, from, to)) counter.add(page)

  const counted = counter.finish(await oldestOrderDate(query))
  const { weekCount, sections, split } = counted
  const result = checkWeek({ week, weekCount, sections })

  const namesChannel = result.status === "finding" && split === "channel" && result.side !== null
  const channels = namesChannel ? await readChannels(query) : []
  const nameIn = (list: { id: string; name: string }[]) => (id: string) =>
    list.find((item) => item.id === id)?.name ?? id

  await service.saveOnce(
    toRow(result, counted, { category: nameIn(categories), channel: nameIn(channels) })
  )
}

/** With deleted channels, because old orders still belong to them. */
async function readChannels(query: Query): Promise<{ id: string; name: string }[]> {
  const { data } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
    withDeleted: true,
  })
  return data
}

/** A database error can hold an order's data, so only its name, its code and its place are kept. */
function withoutDetails(error: any, week: string): Error {
  const places = String(error?.stack).match(/^ +at .+:\d+:\d+\)?$/gm) ?? []
  const name = [error?.name, error?.code].filter(Boolean).join(" ")
  const safe = new Error([`The weekly check for ${week} failed: ${name}`, ...places].join("\n"))
  safe.stack = safe.message
  return safe
}
