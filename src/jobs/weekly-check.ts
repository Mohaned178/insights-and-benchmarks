import type { MedusaContainer } from "@medusajs/framework/types"
import { runCheck } from "../check/run-check"

/** Runs every hour, and stops at once when the last finished week is saved. So it is also the retry. */
export default async function weeklyCheck(container: MedusaContainer): Promise<void> {
  await runCheck(container, new Date())
}

export const config = { name: "weekly-check", schedule: "0 * * * *" }
