'use client'

import { type SearchState, PickerContent } from './PickerContent'
import { type PickerPanelProps } from './PickerPanel'
import { type SelectOption, type RemoteOptions } from './types'
import { useRemoteOptions } from './useRemoteOptions'

export function RemotePanel<TOption extends SelectOption>(
  props: PickerPanelProps<TOption> & SearchState & { remote: RemoteOptions<TOption> },
) {
  return <PickerContent {...props} results={useRemoteOptions(props.remote, props.search)} />
}
