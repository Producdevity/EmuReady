'use client'

import { type KeyboardEvent, type ReactElement } from 'react'
import { ChoiceList, type SelectChoice } from './ChoiceList'
import { PickerSurface } from './PickerSurface'
import { usePickerState } from './usePickerState'

interface ChoiceTriggerProps {
  role: 'combobox'
  'aria-haspopup': 'listbox'
  onKeyDown: (event: KeyboardEvent) => void
}

interface Props<TValue extends string> {
  label: string
  options: readonly SelectChoice<TValue>[]
  value: string | null | undefined
  onChange: (value: TValue) => void
  onClose?: () => void
  renderTrigger: (props: ChoiceTriggerProps) => ReactElement
}

export function ChoicePicker<TValue extends string>(props: Props<TValue>) {
  const picker = usePickerState({ onClose: props.onClose })

  function handlePick(value: TValue) {
    picker.close()
    if (value !== props.value) props.onChange(value)
  }

  return (
    <PickerSurface
      isShort
      open={picker.isOpen}
      onOpenChange={picker.onOpenChange}
      title={props.label}
      trigger={props.renderTrigger({ ...picker.triggerProps, 'aria-haspopup': 'listbox' })}
    >
      <ChoiceList
        label={props.label}
        options={props.options}
        value={props.value}
        initialTyped={picker.initialSearch}
        onPick={handlePick}
      />
    </PickerSurface>
  )
}
