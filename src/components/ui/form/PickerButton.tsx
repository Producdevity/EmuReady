'use client'

import { type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { needsSearch } from './combobox/option-helpers'
import { PickerPanel } from './combobox/PickerPanel'
import { PickerSurface } from './combobox/PickerSurface'
import { type OptionSource, type SelectOption } from './combobox/types'
import { usePickerState } from './combobox/usePickerState'
import { usePreloadOptions } from './combobox/usePreloadOptions'

interface Props {
  label: string
  icon?: LucideIcon
  options: OptionSource<SelectOption>
  chosen: readonly SelectOption[]
  onPick: (option: SelectOption) => void
  searchPlaceholder: string
}

export function PickerButton(props: Props) {
  const preloadProps = usePreloadOptions(props.options)
  const picker = usePickerState({})

  function handlePick(option: SelectOption) {
    picker.close()
    props.onPick(option)
  }

  return (
    <PickerSurface
      open={picker.isOpen}
      onOpenChange={picker.onOpenChange}
      title={props.label}
      isFullHeight={!Array.isArray(props.options)}
      searchFirst={needsSearch(props.options)}
      trigger={
        <Button variant="secondary" size="sm" icon={props.icon} {...preloadProps}>
          {props.label}
        </Button>
      }
    >
      <PickerPanel
        source={props.options}
        label={props.label}
        searchPlaceholder={props.searchPlaceholder}
        initialSearch={picker.initialSearch}
        selectedIds={new Set(props.chosen.map((option) => option.id))}
        knownOptions={new Map(props.chosen.map((option) => [option.id, option]))}
        onPick={handlePick}
      />
    </PickerSurface>
  )
}
