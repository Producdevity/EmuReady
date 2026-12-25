import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type CsvCell, exportCsv } from './export-csv'

const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:test')

beforeEach(() => {
  createObjectURL.mockClear()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
})

afterEach(() => vi.restoreAllMocks())

function exported(row: CsvCell[]) {
  exportCsv({ filename: 'test.csv', header: ['value'], rows: [row] })
  return createObjectURL.mock.calls[0]?.[0].text()
}

it.each([
  ['=HYPERLINK("https://example.org")', `"'=HYPERLINK(""https://example.org"")"`],
  ['+1', "'+1"],
  ['-1', "'-1"],
  ['@SUM(A1)', "'@SUM(A1)"],
  ['＝1', "'＝1"],
  ['＠SUM(A1)', "'＠SUM(A1)"],
  ['\t=1', "'\t=1"],
  ['\r=1', `"'\r=1"`],
])('writes %j as text, so a spreadsheet does not run it', async (cell, expected) => {
  expect(await exported([cell])).toBe(`value\n${expected}`)
})

it('leaves numbers, dates and other text as they are', async () => {
  const date = new Date('2026-12-25T00:00:00Z')
  expect(await exported([-1, date, 'a=b', 'user@example.org', null, 'a,b'])).toBe(
    'value\n-1,2026-12-25T00:00:00.000Z,a=b,user@example.org,,"a,b"',
  )
})
