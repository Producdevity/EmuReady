import { useRef, useState } from 'react'
import { Button, Section } from '@/components/ui'
import { useListMotion } from '@/hooks/useListMotion'
import { cn } from '@/lib/utils'
import { type RouterOutput } from '@/types/trpc'
import { CompareControl } from './CompareControl'
import { DeviceSystemCard } from './DeviceSystemCard'
import { type Comparison } from './useComparison'
import { type DeviceScope } from './useDevicePage'

const SHOWN = 8
const PHONE_SHOWN = 5

interface Props {
  results: RouterOutput['hardwareResults']['device']
  scope: DeviceScope
  comparison: Comparison
  /** Limits a report list to the device or its chip. */
  hardwareFilter: string
}

export function DeviceSystems(props: Props) {
  const { results, comparison } = props
  const [isOpen, setIsOpen] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const isOfChip = props.scope === 'chip' && results.sameChip !== null
  const { systems, otherSystems } = isOfChip && results.sameChip ? results.sameChip : results.own
  const shown = isOpen ? systems : systems.slice(0, SHOWN)
  const { other } = comparison
  const otherSystemById = new Map(other?.own.systems.map((system) => [system.id, system]))

  useListMotion(
    listRef,
    shown.map((system) => system.id),
    'grid',
  )

  if (systems.length === 0) return null

  return (
    <Section
      title="Systems"
      actions={<CompareControl deviceId={results.id} comparison={comparison} />}
    >
      <ul
        ref={listRef}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 desk:grid-cols-3 desk:gap-4.5 xl:grid-cols-4"
      >
        {shown.map((system, index) => (
          <li
            key={system.id}
            data-item={system.id}
            className={cn(!isOpen && index >= PHONE_SHOWN && 'max-sm:hidden')}
          >
            <DeviceSystemCard
              system={system}
              name={isOfChip ? (results.chip?.name ?? results.modelName) : results.modelName}
              comparedWith={
                other && {
                  name: other.modelName,
                  ratings: otherSystemById.get(system.id)?.ratings ?? null,
                }
              }
              reportsHref={`/listings?${props.hardwareFilter}&systemIds=${system.id}`}
            />
          </li>
        ))}
      </ul>
      {systems.length > PHONE_SHOWN && (
        <Button
          variant="secondary"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className={cn('mt-4', systems.length <= SHOWN && 'sm:hidden')}
        >
          {isOpen ? 'Show fewer' : `Show all ${systems.length} systems`}
        </Button>
      )}
      {otherSystems.length > 0 && (
        <p className="mt-4 text-soft">
          {`No reports for ${otherSystems.map((system) => system.name).join(', ')}.`}
        </p>
      )}
    </Section>
  )
}
