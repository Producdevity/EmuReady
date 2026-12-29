import { describe, expect, it } from 'vitest'
import { type FilterOption } from '@/features/reports/browse/shared/report-browse.schemas'
import { getOptionSections, searchOptions } from './option-sections'

function option(number: number, change: Partial<FilterOption> = {}): FilterOption {
  return {
    id: `option-${number}`,
    name: `Pocket ${number}`,
    detail: 'Snapdragon 865',
    group: number % 2 === 0 ? 'Retroid' : 'AYN',
    ratings: [100 - number, 0, 0, 0, 0, 0, 0, 0],
    ...change,
  }
}

const nothing: FilterOption['ratings'] = [0, 0, 0, 0, 0, 0, 0, 0]
const many = Array.from({ length: 40 }, (_, index) => option(index))
const first = { pinnedIds: [], mineIds: [] }

describe('getOptionSections', () => {
  it('shows a short list whole, also the options without reports', () => {
    const options = [option(1), option(2), option(3, { ratings: nothing })]
    expect(getOptionSections(options, first)).toEqual({
      pinned: [],
      mine: [],
      rest: options,
      groups: [],
    })
  })

  it('shows the options with most reports of a long list, and its groups', () => {
    const sections = getOptionSections(many, first)
    expect(sections.rest).toEqual(many.slice(0, 8))
    expect(sections.groups).toEqual([
      { name: 'AYN', optionCount: 20 },
      { name: 'Retroid', optionCount: 20 },
    ])
  })

  it('shows every option of a long list with reports when few are left, and all groups', () => {
    const options = many.map((item, index) => (index < 3 ? item : { ...item, ratings: nothing }))
    const sections = getOptionSections(options, first)
    expect(sections.rest).toEqual(options.slice(0, 3))
    expect(sections.groups).toEqual([
      { name: 'AYN', optionCount: 20 },
      { name: 'Retroid', optionCount: 20 },
    ])
  })

  it('puts chosen options and own devices first, once', () => {
    const sections = getOptionSections(many, {
      pinnedIds: ['option-30'],
      mineIds: ['option-30', 'option-31'],
    })
    expect(sections.pinned.map(({ id }) => id)).toEqual(['option-30'])
    expect(sections.mine.map(({ id }) => id)).toEqual(['option-31'])
    expect(sections.rest).toHaveLength(6)
  })
})

describe('searchOptions', () => {
  it('finds every word in the name or the detail and keeps empty options apart', () => {
    const options = [
      option(1),
      option(2, { detail: 'Dimensity 1100' }),
      option(3, { ratings: nothing }),
    ]
    expect(searchOptions(options, '865 pocket')).toEqual({
      withReports: [options[0]],
      withoutReports: [options[2]],
    })
  })

  it('finds an option by its maker, which its name leaves out', () => {
    const chip = option(1, { name: 'Genio 510', detail: null, group: 'MediaTek' })
    expect(searchOptions([chip, option(2)], 'mediatek genio').withReports).toEqual([chip])
  })
})
