export function toArray<T>(value: T | T[]): T[] {
  return Array.isArray(value) ? value : [value]
}

/** `Map.groupBy`, which Safari has only since 17.4. */
export function groupBy<TItem, TKey>(
  items: Iterable<TItem>,
  getKey: (item: TItem) => TKey,
): Map<TKey, TItem[]> {
  const groups = new Map<TKey, TItem[]>()
  for (const item of items) {
    const key = getKey(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return groups
}
