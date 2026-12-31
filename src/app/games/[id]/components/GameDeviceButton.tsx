import { type GameReportsBrowser } from '@/app/games/[id]/useGameReports'
import { DeviceButton } from '@/features/reports/browse/client/my-devices/DeviceButton'
import { GameDeviceSkeleton } from './GameDeviceSkeleton'

const buttonClassName =
  "w-full desk:min-h-10 desk:w-auto desk:max-w-72 desk:gap-1.5 desk:rounded-button-sm desk:px-3.5 desk:text-[0.9375rem] desk:[&_svg:not([class*='size-'])]:size-4"

interface Props {
  browser: GameReportsBrowser
}

/** The only device in the filter is the one the result is about, else the chosen device. */
export function GameDeviceButton(props: Props) {
  const { filters, names, myDevices, change } = props.browser.controls
  if (filters.type !== 'handheld') return null
  if (!myDevices.keepsServerRows) return <GameDeviceSkeleton />

  const filteredId = filters.deviceIds.length === 1 ? filters.deviceIds[0] : undefined
  const filtered = names.selected?.options.deviceIds?.find((device) => device.id === filteredId)

  function choose(deviceId: string) {
    myDevices.chooseDevice(deviceId)
    if (filters.type !== 'handheld' || !filteredId || filteredId === deviceId) return
    const name = myDevices.devices.find((device) => device.id === deviceId)?.name
    change(
      { ...filters, deviceIds: [deviceId], socIds: [], sameChip: false },
      { name: 'device', labels: name ? [name] : [] },
    )
  }

  return (
    <DeviceButton
      myDevices={myDevices}
      value={filteredId ?? myDevices.chosenDevice?.id}
      name={filtered?.name}
      onChange={choose}
      align="end"
      className={buttonClassName}
    />
  )
}
