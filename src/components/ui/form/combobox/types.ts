import { type QueryKey } from '@tanstack/react-query'

export interface OptionPicture {
  kind: 'logo' | 'cover'
  src: string | null
}

export interface SelectOption {
  id: string
  name: string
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
  fixedOptions?: TOption[]
}

export type OptionSource<TOption extends SelectOption> = TOption[] | RemoteOptions<TOption>

export interface OptionResults<TOption extends SelectOption> {
  options: TOption[]
  hasMore: boolean
  loadMore: () => void
  isLoading: boolean
  isCurrent: (option: SelectOption) => boolean
  hasError: boolean
  retry: () => void
  notice?: string
  requiredSearchLength?: number
}
