import { useRef, useState } from 'react'
import { RatedList } from '@/components/catalog/RatedList'
import { RatedRow } from '@/components/catalog/RatedRow'
import { Badge, Button, Section, SegmentedControl } from '@/components/ui'
import { useListMotion } from '@/hooks/useListMotion'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'

type Results = RouterOutput['hardwareResults']['emulator']

const ROWS = 10
const PHONE_ROWS = 6
const KINDS = [
  { value: 'devices', label: 'Devices' },
  { value: 'chips', label: 'Chips' },
] as const

interface Props {
  devices: Results['devices']
  chips: Results['chips']
  onDevice: Results['onDevice']
}

/** Where the emulator runs best, with the device of the reader on top. */
export function EmulatorDevices(props: Props) {
  const { devices, chips, onDevice } = props
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('devices')
  const [isOpen, setIsOpen] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)

  const rows =
    kind === 'chips'
      ? chips.map((chip) => ({ ...chip, detail: null, href: `/devices?chip=${chip.address}` }))
      : (onDevice
          ? [onDevice, ...devices.filter((device) => device.id !== onDevice.id)]
          : devices
        ).map((device) => ({
          ...device,
          detail: device.chip,
          href: `/devices/${device.address}`,
        }))
  const shown = isOpen ? rows : rows.slice(0, ROWS)

  useListMotion(
    listRef,
    shown.map((row) => row.id),
    'rows',
  )

  if (devices.length === 0) return null

  return (
    <Section
      title="Devices"
      actions={
        chips.length > 0 && (
          <SegmentedControl
            label="Results per"
            size="sm"
            options={KINDS}
            value={kind}
            onChange={(next) => {
              setKind(next)
              setIsOpen(false)
            }}
          />
        )
      }
    >
      <RatedList ref={listRef}>
        {shown.map((row, index) => (
          <RatedRow
            key={row.id}
            itemId={row.id}
            href={row.href}
            title={
              <>
                {row.name}
                {row.id === onDevice?.id && (
                  <Badge variant="primary" size="sm" className="ml-2">
                    My device
                  </Badge>
                )}
              </>
            }
            detail={row.detail}
            ratings={row.ratings}
            className={cn(!isOpen && index >= PHONE_ROWS && 'max-sm:hidden')}
          />
        ))}
      </RatedList>
      {!isOpen && rows.length > PHONE_ROWS && (
        <Button
          variant="secondary"
          onClick={() => setIsOpen(true)}
          className={cn('mt-4', rows.length <= ROWS && 'sm:hidden')}
        >
          {`Show ${rows.length} ${kind}`}
        </Button>
      )}
    </Section>
  )
}
