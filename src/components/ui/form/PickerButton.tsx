'use client'

import { type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { needsSearch } from './combobox/option-helpers'
import { PickerPanel } from './combobox/PickerPanel'
import { PickerSurface } from './combobox/PickerSurface'
import { type OptionSource, type SelectOption } from './combobox/types'
import { usePickerState } from './combobox/usePickerState'

interface Props {
  /** Names the button and the list. */
  label: string
  icon?: LucideIcon
  options: OptionSource<SelectOption>
  /** Marked as chosen and shown first. */
  chosen: readonly SelectOption[]
  onPick: (option: SelectOption) => void
  searchPlaceholder: string
}

/** A button that picks one option to add to a list elsewhere on the page. */
export function PickerButton(props: Props) {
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
      searchFirst={needsSearch(props.options)}
      trigger={
        <Button variant="secondary" size="sm" icon={props.icon}>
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
