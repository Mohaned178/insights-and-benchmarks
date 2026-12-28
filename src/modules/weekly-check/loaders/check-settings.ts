import type { LoaderOptions } from "@medusajs/framework/types"
import { readSettings } from "../../../check/settings"

/** Runs when Medusa starts, so that a wrong setting stops the start with a clear error. */
export default async function checkSettings({ options }: LoaderOptions): Promise<void> {
  readSettings(options)
}
