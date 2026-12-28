export type Category = {
  id: string
  name: string
  rank: number
  parent_category_id: string | null
}

export const NO_CATEGORY = "no_category"

/** Turns a product's categories into one path of IDs, top first. */
export function categoryPaths(categories: Category[]): (ids: string[]) => string[] {
  const byId = new Map(categories.map((category) => [category.id, category]))

  const pathTo = (id: string): Category[] => {
    const path: Category[] = []
    let category = byId.get(id)
    // Medusa does not stop two categories from being each other's parent.
    while (category && !path.includes(category)) {
      path.unshift(category)
      category = byId.get(category.parent_category_id ?? "")
    }
    return path
  }

  return (ids) => {
    const paths = ids.map(pathTo).filter((path) => path.length > 0)
    const isAbove = (path: Category[], other: Category[]) =>
      other.length > path.length && other[path.length - 1] === path[path.length - 1]

    const [first] = paths
      .filter((path) => !paths.some((other) => isAbove(path, other)))
      .sort(byOwnersOrder)
    return first ? first.map(({ id }) => id) : [NO_CATEGORY]
  }
}

/** Medusa ranks a category among its siblings, so the first difference from the top decides. */
function byOwnersOrder(a: Category[], b: Category[]): number {
  const level = a.findIndex((category, i) => category !== b[i])
  if (level === -1) return 0
  return a[level].rank - b[level].rank || (a[level].id < b[level].id ? -1 : 1)
}
