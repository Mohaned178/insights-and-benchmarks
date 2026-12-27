import { readFileSync } from "node:fs"
import { inflateRawSync } from "node:zlib"

export type Sale = {
  sheet: 1 | 2
  invoice: string
  code: string
  description: string
  quantity: number
  date: number // days, as Excel counts them
  price: number
  customer: string
  country: string
}

/** An .xlsx file is a zip. This unpacks one file from it, so no package is needed. */
function unzip(zip: Buffer, name: string): string {
  const end = zip.lastIndexOf("PK\x05\x06")
  let entry = zip.readUInt32LE(end + 16)

  while (zip.toString("latin1", entry, entry + 4) === "PK\x01\x02") {
    const size = zip.readUInt32LE(entry + 20)
    const nameEnd = entry + 46 + zip.readUInt16LE(entry + 28)
    if (zip.toString("utf8", entry + 46, nameEnd) === name) {
      const local = zip.readUInt32LE(entry + 42)
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
      return inflateRawSync(zip.subarray(start, start + size)).toString("utf8")
    }
    entry = nameEnd + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32)
  }
  throw new Error(`${name} is not in the file`)
}

export function readSales(file: string): Sale[] {
  const zip = readFileSync(file)
  const strings = Array.from(
    unzip(zip, "xl/sharedStrings.xml").matchAll(/<si><t[^>]*>([^<]*)<\/t><\/si>/g),
    ([, text]) => text.replaceAll("&amp;", "&")
  )
  const sales: Sale[] = []

  for (const sheet of [1, 2] as const) {
    const xml = unzip(zip, `xl/worksheets/sheet${sheet}.xml`)
    let start = xml.indexOf("</row>") // the end of the header
    let end: number

    while ((end = xml.indexOf("</row>", start + 6)) !== -1) {
      const cells: Record<string, string> = {}
      const row = xml.slice(start, end)
      for (const [, column, type, value] of row.matchAll(
        /<c r="([A-H])\d+"([^>]*)><v>([^<]*)<\/v>/g
      )) {
        cells[column] = type.includes('t="s"') ? strings[Number(value)] : value
      }
      sales.push({
        sheet,
        invoice: cells.A,
        code: cells.B ?? "",
        description: cells.C ?? "",
        quantity: Number(cells.D),
        date: Number(cells.E),
        price: Number(cells.F),
        customer: cells.G ?? "",
        country: cells.H,
      })
      start = end
    }
  }
  return sales
}

/** The five steps in docs/Real_Store_Test.md, section 1. */
export function cleanSales(rows: Sale[]): Sale[] {
  const inFirstSheet = new Set(rows.filter(({ sheet }) => sheet === 1).map(({ invoice }) => invoice))
  const isCancellation = ({ invoice }: Sale) => invoice.startsWith("C")
  const sales = rows.filter(
    (row) =>
      !(row.sheet === 2 && inFirstSheet.has(row.invoice)) &&
      !isCancellation(row) &&
      /^\d{5}/.test(row.code) &&
      row.quantity > 0 &&
      row.price > 0
  )

  const cancellations = new Map<string, Sale>() // without exact duplicates
  for (const row of rows) {
    if (isCancellation(row) && row.customer !== "") {
      const { sheet, ...values } = row
      cancellations.set(JSON.stringify(values), row)
    }
  }

  const byDate = (a: Sale, b: Sale) => a.date - b.date
  const keyOf = ({ customer, code }: Sale, quantity: number) => `${customer}|${code}|${quantity}`
  const candidates = new Map<string, Sale[]>()
  for (const row of cancellations.values()) candidates.set(keyOf(row, -row.quantity), [])
  for (const sale of [...sales].sort(byDate)) candidates.get(keyOf(sale, sale.quantity))?.push(sale)

  const cancelled = new Set<Sale>()
  for (const row of [...cancellations.values()].sort(byDate)) {
    const matching = candidates.get(keyOf(row, -row.quantity))!
    if (matching.length > 0 && matching[0].date <= row.date) cancelled.add(matching.shift()!)
  }
  return sales.filter((sale) => !cancelled.has(sale))
}
