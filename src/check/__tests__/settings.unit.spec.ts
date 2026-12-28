import { readSettings } from "../settings"

describe("readSettings", () => {
  it.each([[undefined], [{}], [{ timezone: undefined }]])("uses UTC and Monday for %j", (options) => {
    expect(readSettings(options)).toEqual({ timezone: "UTC", weekStart: "monday" })
  })

  it("keeps the store's own settings", () => {
    const options = { timezone: "Africa/Cairo", weekStart: "sunday" }

    expect(readSettings(options)).toEqual({ timezone: "Africa/Cairo", weekStart: "sunday" })
  })

  it("accepts the database option that Medusa adds to every module", () => {
    const options = { timezone: "Africa/Cairo", database: { clientUrl: "postgres://" } }

    expect(readSettings(options)).toEqual({ timezone: "Africa/Cairo", weekStart: "monday" })
  })

  it.each([
    [{ timezone: "Cairo" }, 'timezone must be an IANA name such as Africa/Cairo, got "Cairo"'],
    [{ timezone: "" }, 'timezone must be an IANA name such as Africa/Cairo, got ""'],
    [
      { weekStart: "Monday" },
      'weekStart must be one of sunday, monday, tuesday, wednesday, thursday, friday, saturday, got "Monday"',
    ],
    [{ timeZone: "Africa/Cairo" }, 'unknown setting "timeZone", expected timezone or weekStart'],
  ])("rejects %j", (options, message) => {
    expect(() => readSettings(options)).toThrow(new Error(message))
  })
})
