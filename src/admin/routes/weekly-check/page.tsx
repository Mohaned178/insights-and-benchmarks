import { defineRouteConfig } from "@medusajs/admin-sdk"
import Medusa from "@medusajs/js-sdk"
import { useEffect, useState } from "react"
import { Card } from "./card"
import { message, toText, type WeeklyCheckRow } from "./to-text"

// Medusa fills these in when it builds the admin.
declare const __BACKEND_URL__: string | undefined
declare const __AUTH_TYPE__: "session" | "jwt" | undefined
declare const __JWT_TOKEN_STORAGE_KEY__: string | undefined

const sdk = new Medusa({
  baseUrl: __BACKEND_URL__ ?? "/",
  auth: {
    type: __AUTH_TYPE__ ?? "session",
    jwtTokenStorageKey: __JWT_TOKEN_STORAGE_KEY__ || undefined,
  },
})

/** Reads the newest saved check. Opening the page never starts one. */
const WeeklyCheckPage = () => {
  const [text, setText] = useState(message("Loading…"))

  useEffect(() => {
    sdk.client
      .fetch<{ weekly_check: WeeklyCheckRow | null }>("/admin/weekly-check")
      .then(({ weekly_check }) => setText(toText(weekly_check, new Date())))
      .catch((error) => {
        console.error(error)
        setText(message("The result could not be loaded. Reload the page to try again."))
      })
  }, [])

  return <Card text={text} />
}

export const config = defineRouteConfig({ label: "Weekly check" })

export default WeeklyCheckPage
