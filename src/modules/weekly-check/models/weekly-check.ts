import { model } from "@medusajs/framework/utils"

export const WeeklyCheck = model.define("weekly_check", {
  id: model.id().primaryKey(),
  week_start: model.text().unique(), // a date on the store's calendar, not a moment
  status: model.enum(["finding", "whole_store", "none", "not_enough_data"]),
  section: model.json().nullable(),
  usual_count: model.float().nullable(),
  week_count: model.number().nullable(),
  store_change_pct: model.float().nullable(),
  usual_money: model.bigNumber().nullable(),
  week_money: model.bigNumber().nullable(),
  currency: model.text().nullable(),
  history: model.json(),
  sections: model.json().nullable(),
  engine_version: model.text(),
})
