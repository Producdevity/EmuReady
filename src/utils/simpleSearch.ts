export function searchItems<T>(
  items: T[],
  searchQuery: string,
  getSearchableText: (item: T) => string,
): T[] {
  if (!searchQuery.trim()) return items

  const searchWords = searchQuery.trim().toLowerCase().split(/\s+/)

  return items.filter((item) => {
    const text = getSearchableText(item).toLowerCase()
    return searchWords.every((word) => text.includes(word))
  })
}
