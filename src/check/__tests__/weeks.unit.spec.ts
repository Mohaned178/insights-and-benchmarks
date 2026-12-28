import { dateIn, lastFinishedWeek, readingRange, weekNumber } from "../weeks"

describe("lastFinishedWeek", () => {
  it.each([
    ["2026-12-28T09:00Z", "UTC", "monday", "2026-12-21"],
    ["2026-12-27T23:59Z", "UTC", "monday", "2026-12-14"],
    ["2026-12-27T22:30Z", "Africa/Cairo", "monday", "2026-12-21"],
    ["2026-12-28T04:00Z", "America/New_York", "monday", "2026-12-14"],
    ["2026-12-28T09:00Z", "UTC", "sunday", "2026-12-20"],
    // In Cairo the clock jumped from Thursday 23:59 to Friday 01:00.
    ["2026-04-23T21:59Z", "Africa/Cairo", "friday", "2026-04-10"],
    ["2026-04-23T22:00Z", "Africa/Cairo", "friday", "2026-04-17"],
  ])("at %s in %s, weeks from %s: %s", (now, timezone, weekStart, expected) => {
    expect(lastFinishedWeek(new Date(now), { timezone, weekStart })).toBe(expected)
  })
})

describe("dateIn", () => {
  it("gives the date on the store's own calendar", () => {
    const moment = new Date("2026-12-27T22:30Z")

    expect(dateIn("UTC")(moment)).toBe("2026-12-27")
    expect(dateIn("Africa/Cairo")(moment)).toBe("2026-12-28")
  })

  it("does not need Swedish language data", () => {
    const { DateTimeFormat } = Intl
    // A Node.js built with English only answers in English, whatever language is asked for.
    const englishOnly = jest
      .spyOn(Intl, "DateTimeFormat")
      .mockImplementation(((_: unknown, options: Intl.DateTimeFormatOptions) =>
        new DateTimeFormat("en-US", options)) as any)

    const date = dateIn("UTC")(new Date("2026-12-27T22:30Z"))
    englishOnly.mockRestore()

    expect(date).toBe("2026-12-27")
  })
})

describe("weekNumber", () => {
  it.each([
    ["2026-12-21", 12],
    ["2026-12-27", 12],
    ["2026-12-28", 13],
    ["2026-12-20", 11],
    ["2026-09-28", 0],
    ["2026-09-27", -1],
  ])("puts %s in week %i", (date, expected) => {
    expect(weekNumber(date, "2026-12-21")).toBe(expected)
  })
})

describe("readingRange", () => {
  it("is the 13 weeks and one day more on each side", () => {
    expect(readingRange("2026-12-21")).toEqual({
      from: new Date("2026-09-27T00:00Z"),
      to: new Date("2026-12-29T00:00Z"),
    })
  })
})
