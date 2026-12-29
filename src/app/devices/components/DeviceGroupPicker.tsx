'use client'

import { type RailItem } from '@/components/catalog/CatalogRail'
import { PickerPanel } from '@/components/ui/form/combobox/PickerPanel'
import { PickerSurface } from '@/components/ui/form/combobox/PickerSurface'
import { usePickerState } from '@/components/ui/form/combobox/usePickerState'
import { FilterButton } from '@/components/ui/form/FilterButton'
import { formatCountLabel } from '@/utils/text'

interface Props {
  /** "Brand" or "Chip". */
  label: string
  items: readonly RailItem[]
  activeId: string
  onPick: (id: string) => void
  className?: string
}

export function DeviceGroupPicker(props: Props) {
  const picker = usePickerState({})
  const options = props.items.map((item) => ({
    id: item.id,
    name: item.label,
    description: formatCountLabel('device', item.count),
  }))

  return (
    <div className={props.className}>
      <PickerSurface
        open={picker.isOpen}
        onOpenChange={picker.onOpenChange}
        title={props.label}
        searchFirst={picker.isOpenedByKeyboard}
        trigger={
          <FilterButton
            {...picker.triggerProps}
            label={props.label}
            text={options.find((option) => option.id === props.activeId)?.name ?? ''}
            isFullWidth
          />
        }
      >
        <PickerPanel
          source={options}
          label={props.label}
          searchPlaceholder={`Search ${props.label.toLowerCase()}s`}
          initialSearch={picker.initialSearch}
          selectedIds={new Set([props.activeId])}
          knownOptions={new Map()}
          onPick={(option) => {
            picker.close()
            props.onPick(option.id)
          }}
        />
      </PickerSurface>
    </div>
  )
}
