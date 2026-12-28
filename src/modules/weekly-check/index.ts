import { Module } from "@medusajs/framework/utils"
import checkSettings from "./loaders/check-settings"
import WeeklyCheckService from "./service"

export const WEEKLY_CHECK_MODULE = "weekly_check"

export default Module(WEEKLY_CHECK_MODULE, {
  service: WeeklyCheckService,
  loaders: [checkSettings],
})
