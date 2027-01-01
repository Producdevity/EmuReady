import { expect, it } from 'vitest'
import { PAGINATION } from '@/data/constants'
import { BookmarkFiltersSchema } from '@/features/bookmarks/shared/bookmark-filters.schemas'
import { GetMobileHandheldReportsSchema } from '@/features/reports/list/shared/mobile-report-query.schemas'
import {
  CreateCustomFieldCategorySchema,
  UpdateCustomFieldCategoryOrderSchema,
  UpdateCustomFieldCategorySchema,
} from '@/schemas/customFieldCategory'
import { CheckExistingByTgdbIdsSchema } from '@/schemas/game'
import { AdminCreateReleaseSchema } from '@/schemas/releasesAdmin'

const id = '00000000-0000-4000-8000-000000000001'
const INT_MAX = 2 ** 31 - 1

it.each([1.5, 2 ** 31, -(2 ** 31) - 1])('refuses the category order %s of a reorder', (order) => {
  const reorder = (displayOrder: number) =>
    UpdateCustomFieldCategoryOrderSchema.safeParse([{ id, displayOrder }]).success

  expect(reorder(order)).toBe(false)
  expect(reorder(1)).toBe(true)
})

it('puts a new category at 0, but leaves the order alone when an edit does not send it', () => {
  const category = { emulatorId: id, name: 'Test' }
  expect(CreateCustomFieldCategorySchema.parse(category)).toEqual({ ...category, displayOrder: 0 })
  expect(UpdateCustomFieldCategorySchema.parse({ id })).toEqual({ id })
})

it('limits how many TGDB ids one lookup takes', () => {
  const lookup = (length: number) =>
    CheckExistingByTgdbIdsSchema.safeParse({ tgdbGameIds: Array.from({ length }, () => 1) }).success

  expect(lookup(PAGINATION.MAX_LIMIT)).toBe(true)
  expect(lookup(PAGINATION.MAX_LIMIT + 1)).toBe(false)
})

it('takes only positive release version codes', () => {
  const release = (versionCode: number) =>
    AdminCreateReleaseSchema.safeParse({
      channel: 'beta',
      versionName: '1.0',
      fileKey: 'android/beta/test.apk',
      fileSha256: 'a'.repeat(64),
      sizeBytes: 1,
      versionCode,
    }).success

  expect([-1, 0, 1, INT_MAX].filter(release)).toEqual([1, INT_MAX])
})

it('takes only positive ratings and memory sizes as bookmark filters', () => {
  const accepts = (filters: object) => BookmarkFiltersSchema.safeParse(filters).success

  expect([0, 1, INT_MAX].filter((value) => accepts({ performanceIds: [value] }))).toEqual([
    1,
    INT_MAX,
  ])
  expect([0, 1, INT_MAX].filter((value) => accepts({ memoryMin: value }))).toEqual([1, INT_MAX])
})

it('reads the rating ids that installed apps send as text', () => {
  const read = (value: string) =>
    GetMobileHandheldReportsSchema.safeParse({ performanceIds: [value] }).data?.performanceIds

  expect(read('2')).toEqual([2])
  expect(read('-1')).toEqual([-1])
  for (const value of ['1.5', '2147483648', 'Infinity', 'invalid']) {
    expect(read(value), value).toBeUndefined()
  }
})
