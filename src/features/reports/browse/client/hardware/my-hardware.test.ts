import { expect, it } from 'vitest'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { replaceMyDevices } from './my-hardware'

const [OLD, NEW, OTHER] = [1, 2, 3].map((digit) => `00000000-0000-4000-8000-00000000000${digit}`)

function handheld(deviceIds: string[], sameChip = false) {
  const filters = ReportFiltersSchema.parse({ type: 'handheld', deviceIds, sameChip })
  if (filters.type !== 'handheld') throw new Error('Expected handheld filters')
  return filters
}

it('shows the new own device and keeps the other chosen ones', () => {
  expect(replaceMyDevices(handheld([OLD, OTHER], true), [OLD], [NEW])).toMatchObject({
    deviceIds: [NEW, OTHER],
    sameChip: true,
  })
})

it('drops the filter when the last own device is removed', () => {
  expect(replaceMyDevices(handheld([OLD], true), [OLD], [])).toMatchObject({
    deviceIds: [],
    sameChip: false,
  })
})
