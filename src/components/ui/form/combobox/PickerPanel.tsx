'use client'

import { type ReactElement, type ReactNode, useState } from 'react'
import { RemotePanel } from './RemotePanel'
import { StaticPanel } from './StaticPanel'
import { type OptionSource, type SelectOption } from './types'

export interface PickerPanelProps<TOption extends SelectOption> {
  source: OptionSource<TOption>
  label: string
  searchPlaceholder: string
  initialSearch: string
  selectedIds: ReadonlySet<string>
  knownOptions: ReadonlyMap<string, SelectOption>
  multiple?: boolean
  onPick: (option: SelectOption, source: TOption | null) => void
  onUseText?: (text: string) => void
  emptyMessage?: ReactElement
  footer?: ReactNode
}

export function PickerPanel<TOption extends SelectOption>(props: PickerPanelProps<TOption>) {
  const [search, setSearch] = useState(props.initialSearch)

  if (Array.isArray(props.source)) {
    return (
      <StaticPanel {...props} options={props.source} search={search} onSearchChange={setSearch} />
    )
  }
  return <RemotePanel {...props} remote={props.source} search={search} onSearchChange={setSearch} />
}
