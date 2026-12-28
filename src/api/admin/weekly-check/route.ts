import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The newest check, not the latest week, so it stays right after weekStart changes. */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "weekly_check",
    fields: [
      "id",
      "week_start",
      "status",
      "section",
      "usual_count",
      "week_count",
      "store_change_pct",
      "usual_money",
      "week_money",
      "currency",
      "history",
      "sections",
      "engine_version",
      "created_at",
    ],
    pagination: { take: 1, order: { created_at: "DESC" } },
  })

  res.json({ weekly_check: data[0] ?? null })
}
