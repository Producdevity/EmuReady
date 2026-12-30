import { ChevronRight } from 'lucide-react'
import { type ReactElement } from 'react'
import { ChoiceList } from '@/components/ui/form/combobox/ChoiceList'
import { PickerSurface } from '@/components/ui/form/combobox/PickerSurface'
import { usePickerState } from '@/components/ui/form/combobox/usePickerState'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { type MyDevice } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'

export const ALL_DEVICES = { value: 'all', label: 'All devices' } as const

interface Props {
  devices: MyDevice[]
  /** The ID of a device, or the value of `ALL_DEVICES`. */
  value: string | undefined
  onChange: (value: string) => void
  hasAllDevices?: boolean
  onEdit: () => void
  trigger: ReactElement
  align?: 'start' | 'end'
  sideOffset?: number
}

export function DeviceMenu(props: Props) {
  const { devices } = props
  const picker = usePickerState({})
  const detailsQuery = api.devices.getByIds.useQuery(
    { ids: devices.map((device) => device.id).slice(0, LOOKUP_PAGINATION.MAX_LIMIT) },
    { enabled: devices.length > 0 },
  )
  const options = devices.map((device) => ({
    value: device.id,
    label: device.name,
    detail: detailsQuery.data?.find((found) => found.id === device.id)?.soc?.name,
  }))

  function handleOpenChange(isOpen: boolean) {
    if (isOpen && devices.length === 0) props.onEdit()
    else picker.onOpenChange(isOpen)
  }

  return (
    <PickerSurface
      isShort
      open={picker.isOpen}
      onOpenChange={handleOpenChange}
      title="Your device"
      trigger={props.trigger}
      align={props.align}
      sideOffset={props.sideOffset}
    >
      <ChoiceList
        label="Your device"
        options={props.hasAllDevices ? [...options, ALL_DEVICES] : options}
        value={props.value}
        initialTyped=""
        onPick={(value) => {
          picker.close()
          props.onChange(value)
        }}
      />
      <div className="shrink-0 border-t p-1.5">
        <button
          type="button"
          onClick={() => {
            picker.close()
            props.onEdit()
          }}
          className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[0.9375rem] leading-5 font-medium hover:bg-accent-soft focus-visible:-outline-offset-2 max-sm:min-h-12 max-sm:text-base pointer-coarse:min-h-12 pointer-coarse:text-base"
        >
          Edit your devices
          <ChevronRight aria-hidden className="size-4 shrink-0 text-soft" />
        </button>
      </div>
    </PickerSurface>
  )
}
