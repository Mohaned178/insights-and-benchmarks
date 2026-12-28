// The groups, sides and weeks of docs/Real_Store_Test.md.

export const GROUPS: [group: string, words: string][] = [
  ["christmas", "CHRISTMAS XMAS ADVENT SANTA REINDEER SNOWFLAKE SNOWMAN"],
  ["bags", "BAG HANDBAG PURSE SHOPPER LUGGAGE RUCKSACK"],
  [
    "kitchen",
    "MUG CUP TEA CAKE PLATE BOWL JAM LUNCH BOTTLE KITCHEN BAKING SPOON GLASS TIN TRAY NAPKIN JUG CUTLERY COASTER APRON EGG RECIPE COFFEE JAR FOOD SNACK DOILY",
  ],
  ["lights and candles", "LIGHT CANDLE LANTERN LAMP INCENSE"],
  [
    "paper and party",
    "CARD PAPER WRAP NOTEBOOK PENCIL STICKER TISSUE RIBBON PEN BUNTING BALLOON PARTY GARLAND STATIONERY CHALK TAPE",
  ],
  [
    "decor",
    "SIGN FRAME CLOCK HEART HANGER HOOK DOORMAT CUSHION MIRROR DRAWER CABINET DECORATION HOLDER WALL BOX FLOWER WREATH KNOB STAND",
  ],
  ["other", ""], // every description contains "", so this one takes the rest
]

export const groupOf = (description: string): string => {
  const text = description.toUpperCase()
  return GROUPS.find(([, words]) => words.split(" ").some((word) => text.includes(word)))![0]
}
export const sideOf = (country: string) => (country === "United Kingdom" ? "UK" : "abroad")

const FIRST_MONDAY = 40147 // 30 November 2009, as Excel counts days
export const weekOf = (date: number) => Math.floor((Math.floor(date) - FIRST_MONDAY) / 7)
export const dayOf = (week: number) =>
  new Date(Date.UTC(2009, 10, 30 + 7 * week)).toISOString().slice(0, 10)
