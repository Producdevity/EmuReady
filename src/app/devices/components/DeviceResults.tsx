import { useRef } from 'react'
import { DeviceCard } from '@/components/catalog/DeviceCard'
import { type DeviceListAddress } from '@/features/reports/hardware-results/shared/device-list-address'
import { useListMotion } from '@/hooks/useListMotion'
import { type MyDevice } from '@/hooks/useMyDevices'
import { type RouterOutput } from '@/types/trpc'
import { formatCountLabel } from '@/utils/text'

type DeviceList = RouterOutput['hardwareResults']['devices']

interface Props {
  list: DeviceList
  address: DeviceListAddress
  ownDevices: readonly MyDevice[]
}

export function DeviceResults(props: Props) {
  const { list, address } = props
  const listRef = useRef<HTMLUListElement>(null)
  const isMostReported = !address.search && !address.isByName && !list.brand && !list.chip

  useListMotion(
    listRef,
    list.devices.map((device) => device.id),
    'grid',
  )

  return (
    <section aria-labelledby="device-results">
      <h2 id="device-results" aria-live="polite" className="text-section">
        {getTitle(list, address)}
      </h2>
      <p className="mb-4 text-soft tabular-nums">
        {isMostReported
          ? `${formatCountLabel('device', list.pagination.total)} with reports`
          : [
              formatCountLabel('device', list.pagination.total),
              formatCountLabel('report', list.reportCount),
            ].join(', ')}
      </p>
      <ul
        ref={listRef}
        className="grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 desk:gap-4 xl:grid-cols-3"
      >
        {list.devices.map((device) => (
          <li key={device.id} data-item={device.id}>
            <DeviceCard
              device={device}
              isOwn={props.ownDevices.some((own) => own.id === device.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

function getTitle(list: DeviceList, address: DeviceListAddress): string {
  if (address.search) return `Devices for “${address.search}”`
  if (list.chip) return list.chip.name
  if (list.brand) return list.brand.name
  return address.isByName ? 'A to Z' : 'Most reported'
}
