import { categoryPaths, type Category } from "../categories"

const category = (id: string, rank: number, parent: string | null = null): Category => ({
  id,
  name: id,
  rank,
  parent_category_id: parent,
})
const below = [
  category("women", 0, "clothing"),
  category("men", 1, "clothing"),
  category("shirts", 0, "women"),
  category("dresses", 1, "women"),
]
const tree = [category("clothing", 0), category("sale", 1), ...below]
const saleFirst = [category("clothing", 1), category("sale", 0), ...below]

describe("categoryPaths", () => {
  it.each([
    ["drops a category above another one", tree, ["clothing", "dresses", "sale"], ["clothing", "women", "dresses"]],
    ["follows the owner's order", saleFirst, ["clothing", "dresses", "sale"], ["sale"]],
    ["takes the first of two in one category", tree, ["dresses", "shirts"], ["clothing", "women", "shirts"]],
    ["compares from the top down", tree, ["men", "dresses"], ["clothing", "women", "dresses"]],
    ["accepts a category with others below it", tree, ["women"], ["clothing", "women"]],
    ["has a path for a product without categories", tree, [], ["no_category"]],
    ["ignores a category that does not exist", tree, ["deleted"], ["no_category"]],
    ["takes the first ID at the same rank", [category("b", 0), category("a", 0)], ["b", "a"], ["a"]],
  ])("%s", (_, categories, ids, expected) => {
    const pathOf = categoryPaths(categories)

    expect(pathOf(ids)).toEqual(expected)
    expect(pathOf([...ids].reverse())).toEqual(expected)
  })

  it("ends when two categories are each other's parent", () => {
    const pathOf = categoryPaths([category("a", 0, "b"), category("b", 0, "a")])

    expect(pathOf(["a"])).toEqual(["b", "a"])
  })
})
