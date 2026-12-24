const PAGES_IN_A_ROW = 3

/** Three pages around the current one, with the first and the last page. */
export function getShownPages(page: number, pages: number): number[] {
  const start = Math.max(1, Math.min(page - 1, pages - PAGES_IN_A_ROW + 1))
  const row = Array.from({ length: PAGES_IN_A_ROW }, (_, index) => start + index)
  return [...new Set([1, ...row, pages])].filter((number) => number <= pages).sort((a, b) => a - b)
}
