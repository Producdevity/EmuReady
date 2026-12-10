import { searchItems } from '@/utils/simpleSearch'
import { type OptionSource, type SelectOption } from './types'

export function filterOptions<TOption extends SelectOption>(
  options: TOption[],
  search: string,
): TOption[] {
  return searchItems(options, search, (option) =>
    [option.name, option.badgeName, option.description].filter(Boolean).join(' '),
  )
}

/** True for lists that show nothing until a search is typed. */
export function needsSearch<TOption extends SelectOption>(source: OptionSource<TOption>) {
  return !Array.isArray(source) && Boolean(source.minSearchLength)
}

/** Joins two lists and keeps the first option for every ID. */
export function mergeOptions<TOption extends SelectOption>(
  first: TOption[],
  second: TOption[],
): TOption[] {
  const byId = new Map<string, TOption>()
  for (const option of [...first, ...second]) {
    if (!byId.has(option.id)) byId.set(option.id, option)
  }
  return [...byId.values()]
}
