// Shows the admin page in a browser, with an invented store in a temporary database.
// Run: pnpm preview
process.env.NODE_ENV = "development" // only then does Medusa build the admin from src/admin
process.env.PORT = "9000"
process.env.MEDUSA_WORKER_MODE = "server" // without the hourly job, which would add a row

const withoutJest = require("./without-jest")
const { Modules } = require("@medusajs/framework/utils")
const { WEEKLY_CHECK_MODULE } = require("../src/modules/weekly-check")

const EMAIL = "admin@example.com"
const PASSWORD = "preview"

/** The picture in the design, section 8. */
const example = {
  week_start: "2026-12-21",
  status: "finding",
  section: { path: ["Clothing", "Women", "Dresses"], side: "Marketplace" },
  usual_count: 200,
  week_count: 10,
  store_change_pct: -18.5,
  usual_money: 80000,
  week_money: 4000,
  currency: "egp",
  history: [198, 205, 190, 202, 210, 196, 188, 204, 201, 207, 195, 197, 10],
  sections: null,
  engine_version: "1",
}
const store = [505, 490, 512, 498, 507, 495, 488, 510, 503, 497, 502, 498]
const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)

const STATES = [
  ["No check yet", null],
  ["A section fell", example],
  [
    "Arabic names, a long one, and no sales at all",
    {
      ...example,
      section: {
        path: ["ملابس نسائية", "فساتين سهرة طويلة بأكمام مطرزة للمناسبات الخاصة والأعراس"],
        side: "Abroad",
      },
      usual_count: 120,
      week_count: 0,
      week_money: 0,
      history: [118, 125, 121, 117, 123, 119, 126, 120, 116, 124, 118, 122, 0],
    },
  ],
  [
    "The whole store fell",
    {
      ...example,
      status: "whole_store",
      section: null,
      usual_count: 500,
      week_count: 380,
      store_change_pct: -24,
      history: [...store, 380],
      sections: [
        { category: "No category", usual: 50, current: 45 },
        { category: "Clothing", usual: 300, current: 220 },
        { category: "Home", usual: 150, current: 115 },
      ],
    },
  ],
  [
    "No clear drop",
    {
      ...example,
      status: "none",
      section: null,
      usual_count: 500,
      week_count: 485,
      store_change_pct: -3,
      history: [...store, 485],
    },
  ],
  [
    "Collecting history",
    {
      ...example,
      status: "not_enough_data",
      section: null,
      usual_count: null,
      week_count: 485,
      store_change_pct: null,
      usual_money: null,
      history: [...store.slice(5), 485],
    },
  ],
  [
    "Too few sales",
    {
      ...example,
      status: "not_enough_data",
      section: null,
      usual_count: 60,
      week_count: 55,
      store_change_pct: null,
      history: [61, 58, 63, 60, 59, 62, 57, 60, 58, 62, 61, 59, 55],
    },
  ],
  ["The last check was 10 days ago", { ...example, created_at: tenDaysAgo }],
  ["The request fails", "no table"],
]

async function createAdmin(container) {
  const authModule = container.resolve(Modules.AUTH)
  const user = await container.resolve(Modules.USER).createUsers({ email: EMAIL })
  const { authIdentity, error } = await authModule.register("emailpass", {
    body: { email: EMAIL, password: PASSWORD },
  })
  if (error) throw new Error(error)
  await authModule.updateAuthIdentities({ id: authIdentity.id, app_metadata: { user_id: user.id } })
}

async function show([title, row], { dbConnection, getContainer }) {
  await dbConnection.raw(row === "no table" ? "drop table weekly_check" : "delete from weekly_check")
  if (row && row !== "no table") await getContainer().resolve(WEEKLY_CHECK_MODULE).saveOnce(row)
  console.log(`Now: ${title}. Reload the page.`)
}

async function main(options) {
  await createAdmin(options.getContainer())
  console.log(`\nOpen http://localhost:${process.env.PORT}/app and log in: ${EMAIL} / ${PASSWORD}`)
  console.log("Enter: the next state. Ctrl+C: stop, and delete the temporary database\n")

  // The runner has two handlers of its own, which would clean up twice.
  process.removeAllListeners("SIGINT")
  const stopped = new Promise((resolve) => process.once("SIGINT", resolve))
  await Promise.race([stopped, showAll(options)])
  await stopped
}

/** One state after the other, also when Enter is pressed quickly. */
async function showAll(options) {
  const [first, ...others] = STATES
  await show(first, options)
  for await (const _ of process.stdin) {
    if (others.length > 0) await show(others.shift(), options)
  }
}

withoutJest(main, {
  hooks: {
    // The runner always turns the admin off.
    beforeServerStart: () => {
      require("../medusa-config").admin.disable = false
    },
  },
})
