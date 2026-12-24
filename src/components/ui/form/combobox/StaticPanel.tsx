'use client'

import { type SearchState, PickerContent } from './PickerContent'
import { type PickerPanelProps } from './PickerPanel'
import { type SelectOption } from './types'
import { useStaticOptions } from './useStaticOptions'

export function StaticPanel<TOption extends SelectOption>(
  props: PickerPanelProps<TOption> & SearchState & { options: TOption[] },
) {
  return <PickerContent {...props} results={useStaticOptions(props.options, props.search)} />
}
