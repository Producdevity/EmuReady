const UNCATEGORIZED_SORT_ORDER = Number.MAX_SAFE_INTEGER

export interface GroupedCustomFields<T> {
  categoryId: string
  categoryName: string
  displayOrder: number
  fields: T[]
}

interface SortableCustomField {
  customFieldDefinition: {
    categoryId?: string | null
    categoryOrder?: number
    displayOrder?: number
    category?: {
      name?: string
      displayOrder?: number
    } | null
  }
}

export function sortCustomFieldsByCategory<T extends SortableCustomField>(
  fields: T[],
): GroupedCustomFields<T>[] {
  const fieldsByCategory = fields.reduce(
    (acc, field) => {
      const categoryId = field.customFieldDefinition.categoryId || 'uncategorized'
      const categoryName = field.customFieldDefinition.category?.name || 'Uncategorized'
      const displayOrder =
        field.customFieldDefinition.category?.displayOrder ?? UNCATEGORIZED_SORT_ORDER

      if (!acc[categoryId]) {
        acc[categoryId] = { categoryName, displayOrder, fields: [] }
      }
      acc[categoryId].fields.push(field)
      return acc
    },
    {} as Record<string, { categoryName: string; displayOrder: number; fields: T[] }>,
  )

  Object.values(fieldsByCategory).forEach((group) => {
    group.fields.sort(
      (a, b) =>
        (a.customFieldDefinition.categoryOrder ?? 0) -
          (b.customFieldDefinition.categoryOrder ?? 0) ||
        (a.customFieldDefinition.displayOrder ?? 0) - (b.customFieldDefinition.displayOrder ?? 0),
    )
  })

  return Object.entries(fieldsByCategory)
    .map(([categoryId, data]) => ({ categoryId, ...data }))
    .sort((a, b) => {
      if (a.categoryId === 'uncategorized') return 1
      if (b.categoryId === 'uncategorized') return -1
      return a.displayOrder - b.displayOrder
    })
}
