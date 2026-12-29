export type CsvCell = string | number | boolean | null | undefined | Date

/** Spreadsheets run a text that starts with one of these characters as a formula. */
const FORMULA_START = /^[=+\-@＝＋－＠\t\r\n]/

function toText(v: CsvCell): string {
  if (typeof v === 'string') return FORMULA_START.test(v) ? `'${v}` : v
  return v instanceof Date ? v.toISOString() : String(v ?? '')
}

function escapeCell(v: CsvCell): string {
  const s = toText(v)
  const needsQuote = /[",\r\n]/.test(s)
  const escaped = s.replace(/"/g, '""')
  return needsQuote ? `"${escaped}"` : escaped
}

function buildCsvString(header: string[], rows: CsvCell[][]): string {
  const head = header.map(escapeCell).join(',')
  const body = rows.map((r) => r.map(escapeCell).join(',')).join('\n')
  return [head, body].filter(Boolean).join('\n')
}

export function exportCsv(params: { filename: string; header: string[]; rows: CsvCell[][] }): void {
  const csv = buildCsvString(params.header, params.rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = params.filename
  a.click()
  URL.revokeObjectURL(url)
}
