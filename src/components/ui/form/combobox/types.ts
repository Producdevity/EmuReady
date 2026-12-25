import { type QueryKey } from '@tanstack/react-query'

/** What stands in front of a name: the logo of an emulator or the cover of a game. */
export interface OptionPicture {
  kind: 'logo' | 'cover'
  src: string | null
}

export interface SelectOption {
  id: string
  name: string
  /** Secondary text shown next to the name and included in static searches. */
  description?: string
  badgeName?: string
  picture?: OptionPicture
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
