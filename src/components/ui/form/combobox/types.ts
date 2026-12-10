import { type QueryKey } from '@tanstack/react-query'

export interface SelectOption {
  id: string
  name: string
  /** Secondary text shown next to the name and included in static searches. */
  description?: string
  /** Shorter name for the badge of a selected option. */
  badgeName?: string
}

export interface OptionPage<TOption extends SelectOption> {
  options: TOption[]
  hasMore: boolean
  notice?: string
}

export interface OptionPageInput {
  search: string | undefined
  limit: number
  offset: number
}

/** Options that are searched and paged on the server. */
export interface RemoteOptions<TOption extends SelectOption> {
  queryKey: QueryKey
  loadPage: (input: OptionPageInput) => Promise<OptionPage<TOption>>
  /** Characters needed before the first request. Leave out to let people browse. */
  minSearchLength?: number
  /** Options that stay available while the server list is loading or down. */
  fixedOptions?: TOption[]
}

export type OptionSource<TOption extends SelectOption> = TOption[] | RemoteOptions<TOption>

export interface OptionResults<TOption extends SelectOption> {
  options: TOption[]
  hasMore: boolean
  loadMore: () => void
  isLoading: boolean
  /** False for an option that was found by the previous search. */
  isCurrent: (option: SelectOption) => boolean
  hasError: boolean
  retry: () => void
  notice?: string
  /** Set when the search is too short to send. */
  requiredSearchLength?: number
}
