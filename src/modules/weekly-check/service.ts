import { MedusaService } from "@medusajs/framework/utils"
import { readSettings, type Settings } from "../../check/settings"
import { WeeklyCheck } from "./models/weekly-check"

/** One finished week. Names, not IDs, because a category can be deleted later. */
export type NewWeeklyCheck = {
  week_start: string
  status: "finding" | "whole_store" | "none" | "not_enough_data"
  section: { path: string[] | null; side: string | null } | null
  usual_count: number | null
  week_count: number | null
  store_change_pct: number | null
  usual_money: number | null
  week_money: number | null
  currency: string | null
  history: number[]
  sections: { category: string; usual: number; current: number }[] | null
  engine_version: string
}

export default class WeeklyCheckService extends MedusaService({ WeeklyCheck }) {
  readonly settings: Settings

  constructor(container: Record<string, unknown>, options?: Record<string, unknown>) {
    super(container, options)
    this.settings = readSettings(options)
  }

  async hasWeek(week: string): Promise<boolean> {
    const rows = await this.listWeeklyChecks({ week_start: week }, { select: ["id"], take: 1 })
    return rows.length > 0
  }

  /** The database allows one row per week. A second row for the same week is ignored. */
  async saveOnce(row: NewWeeklyCheck): Promise<void> {
    try {
      // Medusa types a json column as an object, but it also holds a list.
      await this.createWeeklyChecks(row as any)
    } catch (error) {
      if (!(await this.hasWeek(row.week_start))) throw error
    }
  }
}
