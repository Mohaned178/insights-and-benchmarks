import { checkInput } from "../check-input"
import type { EngineInput } from "../types"

const hundreds = (length = 13): number[] => Array(length).fill(100)

const validInput = (): EngineInput => ({
  week: "2026-12-21",
  weekCount: 13,
  sections: [
    { path: ["a"], side: null, weeks: hundreds() },
    { path: ["b"], side: null, weeks: hundreds() },
  ],
})

describe("checkInput", () => {
  it("accepts valid input", () => {
    expect(() => checkInput(validInput())).not.toThrow()
  })

  it("accepts no weeks and no sections", () => {
    expect(() => checkInput({ week: "2026-12-21", weekCount: 0, sections: [] })).not.toThrow()
  })

  it("accepts fractions", () => {
    const input = validInput()
    input.sections[0].weeks[12] = 20.2
    expect(() => checkInput(input)).not.toThrow()
  })

  it("accepts the same path with another side", () => {
    const input = validInput()
    input.sections = [
      { path: ["a"], side: "web", weeks: hundreds() },
      { path: ["a"], side: "market", weeks: hundreds() },
    ]
    expect(() => checkInput(input)).not.toThrow()
  })

  it.each([14, -1, 12.5])("rejects a week count of %p", (weekCount) => {
    expect(() => checkInput({ ...validInput(), weekCount })).toThrow(
      `weekCount must be a whole number from 0 to 13, got ${weekCount}`
    )
  })

  it("rejects a list of another length", () => {
    const input = validInput()
    input.sections[1].weeks = hundreds(12)
    expect(() => checkInput(input)).toThrow("sections[1].weeks has 12 values, expected 13")
  })

  it.each([-3, NaN, Infinity])("rejects a count of %p", (count) => {
    const input = validInput()
    input.sections[0].weeks[4] = count
    expect(() => checkInput(input)).toThrow(
      `sections[0].weeks[4] must be a number of 0 or more, got ${count}`
    )
  })

  it("rejects a week that was never filled in", () => {
    const input = validInput()
    const weeks: number[] = new Array(13)
    for (let week = 0; week < 12; week++) weeks[week] = 100
    input.sections[0].weeks = weeks
    expect(() => checkInput(input)).toThrow(
      "sections[0].weeks[12] must be a number of 0 or more, got undefined"
    )
  })

  it("rejects an empty path", () => {
    const input = validInput()
    input.sections[1].path = []
    expect(() => checkInput(input)).toThrow("sections[1].path is empty")
  })

  it("rejects a repeated path and side", () => {
    const input = validInput()
    input.sections[1].path = ["a"]
    expect(() => checkInput(input)).toThrow(
      "sections[1] repeats the path and side of sections[0]"
    )
  })
})
