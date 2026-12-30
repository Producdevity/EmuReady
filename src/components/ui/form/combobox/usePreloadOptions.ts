import { QueryClientContext } from '@tanstack/react-query'
import { useContext } from 'react'
import { needsSearch } from './option-helpers'
import { type OptionSource, type SelectOption } from './types'
import { getOptionsQuery } from './useRemoteOptions'

/** Loads the first page when a pointer or the focus reaches the field, before it is opened. */
export function usePreloadOptions<TOption extends SelectOption>(source: OptionSource<TOption>) {
  const queryClient = useContext(QueryClientContext)

  function preload() {
    if (Array.isArray(source) || needsSearch(source)) return
    queryClient?.infiniteQuery(getOptionsQuery(source, '')).catch(() => undefined)
  }

  return { onPointerEnter: preload, onFocus: preload }
}
