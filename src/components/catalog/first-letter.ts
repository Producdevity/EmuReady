/** The capital letter an entry is filed under. */
export function getFirstLetter(name: string): string {
  return name.trim().slice(0, 1).toUpperCase()
}
