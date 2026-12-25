import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { type FilterOption } from '@/features/reports/browse/shared/report-browse.schemas'
import { normalizeString } from '@/utils/text'

const GROUPS_FROM = 30
const MOST_REPORTS = 8
const MOST_REPORTS_BESIDE_OTHERS = 6

export interface OptionGroup {
  name: string
  optionCount: number
}

export interface OptionSections {
  pinned: FilterOption[]
  mine: FilterOption[]
  /** The options with most reports first, in part when there are groups to open. */
  rest: FilterOption[]
  groups: OptionGroup[]
}

export function hasReports(option: FilterOption): boolean {
  return countReports(option.ratings) > 0
}

export function getOptionSections(
  options: readonly FilterOption[],
  first: { pinnedIds: readonly string[]; mineIds: readonly string[] },
): OptionSections {
  const pinned = options.filter((option) => first.pinnedIds.includes(option.id))
  const mine = options.filter(
    (option) => first.mineIds.includes(option.id) && !pinned.includes(option),
  )
  const rest = options.filter((option) => !pinned.includes(option) && !mine.includes(option))
  const groups = rest.length > GROUPS_FROM ? getGroups(options) : []
  if (groups.length === 0) return { pinned, mine, rest, groups }

  const isAlone = pinned.length + mine.length === 0
  const withReports = rest.filter(hasReports)
  const shown = isAlone ? MOST_REPORTS : MOST_REPORTS_BESIDE_OTHERS
  return {
    pinned,
    mine,
    rest: withReports.length > GROUPS_FROM ? withReports.slice(0, shown) : withReports,
    groups,
  }
}

function getGroups(options: readonly FilterOption[]): OptionGroup[] {
  const counts = new Map<string, number>()
  for (const { group } of options) {
    if (group !== null) counts.set(group, (counts.get(group) ?? 0) + 1)
  }
  if (counts.size < 2) return []
  return [...counts]
    .map(([name, optionCount]) => ({ name, optionCount }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

/** Options that contain every word, with those without reports apart. */
export function searchOptions(options: readonly FilterOption[], search: string) {
  const words = normalizeString(search).split(/\s+/).filter(Boolean)
  const found = options.filter((option) => {
    const text = normalizeString([option.name, option.detail, option.group].join(' '))
    return words.every((word) => text.includes(word))
  })
  return {
    withReports: found.filter(hasReports),
    withoutReports: found.filter((option) => !hasReports(option)),
  }
}
