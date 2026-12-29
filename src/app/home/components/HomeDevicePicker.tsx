import { useId } from 'react'
import { type HomeDevice } from '@/app/home/useHomeDevice'
import { Autocomplete, Button, Skeleton } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { HOME_PAGE_LIMITS } from '@/data/constants'
import { useDeviceOptions } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { type MyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

const TILE_COUNT = 5

interface Props {
  device: HomeDevice | null
  myDevices: MyDevices
  isPending: boolean
  onChoose: (deviceId: string | null) => void
}

export function HomeDevicePicker(props: Props) {
  const { device, myDevices, onChoose } = props
  const ownDevice = myDevices.devices.at(0)
  const titleId = useId()
  const deviceOptions = useDeviceOptions()
  const statisticsQuery = api.listings.statistics.useQuery()
  const devicesQuery = api.devices.trendingSummary.useQuery({
    limit: HOME_PAGE_LIMITS.TRENDING_DEVICES,
  })
  const devices = devicesQuery.data?.allTime.slice(0, TILE_COUNT)
  const deviceCount = statisticsQuery.data?.devices.toLocaleString('en')
  const isListed = devices?.some((entry) => entry.id === device?.id)

  return (
    <section aria-labelledby={titleId}>
      <div className="mb-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 id={titleId} className="font-semibold">
          Choose your device
        </h2>
        <div className="flex min-w-0 items-center gap-x-4 max-sm:basis-full">
          {device || ownDevice ? (
            <>
              {device && (
                <Button variant="link" className="h-auto p-0" onClick={() => onChoose(null)}>
                  Show all devices
                </Button>
              )}
              {device && !ownDevice && (
                <Button
                  variant="link"
                  className="h-auto p-0"
                  isBusy={myDevices.isSaving}
                  onClick={() => {
                    myDevices.save([{ id: device.id, name: device.name }]).catch(() => undefined)
                  }}
                >
                  Save as my device
                </Button>
              )}
              {ownDevice && (
                <Button
                  variant="link"
                  className="h-auto min-w-0 shrink p-0"
                  onClick={() => onChoose(ownDevice.id)}
                >
                  <span className="truncate">{`Back to ${ownDevice.name}`}</span>
                </Button>
              )}
            </>
          ) : (
            <p className="text-soft">All devices</p>
          )}
        </div>
      </div>
      <ul className="grid grid-cols-2 large-text:grid-cols-1 gap-3 sm:grid-cols-3 desk:grid-cols-2 desk:gap-4 xl:grid-cols-3">
        {devices?.map((entry) => {
          const isChosen = entry.id === device?.id
          return (
            <li key={entry.id}>
              <button
                type="button"
                aria-pressed={isChosen}
                disabled={props.isPending}
                onClick={() => onChoose(isChosen ? null : entry.id)}
                className={cn(
                  keySurfaceClassName,
                  pressMotionClassName,
                  'flex h-full min-h-20.5 w-full cursor-pointer flex-col justify-center rounded-list px-3.5 py-2.5 text-left sm:min-h-19',
                )}
              >
                <span className="leading-5 font-semibold text-pretty wrap-anywhere">
                  {`${entry.brandName} ${entry.modelName}`}
                </span>
                <span className="mt-0.5 text-sm text-soft">{entry.socName}</span>
              </button>
            </li>
          )
        })}
        {devicesQuery.isPending &&
          Array.from({ length: TILE_COUNT }, (_, index) => (
            <Skeleton key={index} className="h-20.5 rounded-list sm:h-19" />
          ))}
        <li className="min-h-20.5 sm:min-h-19">
          <Autocomplete
            aria-label="Another device"
            placeholder={deviceCount ? `All ${deviceCount} devices` : 'All devices'}
            searchPlaceholder="Search devices"
            options={deviceOptions}
            value={isListed ? null : (device?.id ?? null)}
            selectedOption={device && !isListed ? device : null}
            onChange={onChoose}
            className="h-full"
            triggerClassName={cn(
              keySurfaceClassName,
              pressMotionClassName,
              'h-full min-h-[inherit] rounded-list px-3.5 data-placeholder:font-semibold data-placeholder:text-accent',
            )}
          />
        </li>
      </ul>
    </section>
  )
}
