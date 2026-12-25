import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'
import { type RankedEmulator } from '@/app/emulators/emulator-ranking'
import { RatedRow } from '@/components/catalog/RatedRow'
import { EmulatorLogo } from '@/components/icons'
import { Button, List } from '@/components/ui'
import { useListMotion } from '@/hooks/useListMotion'
import { cn } from '@/lib/utils'

const ROWS = 5
const PHONE_ROWS = 3

interface Props {
  /** From the second place on. */
  entries: readonly RankedEmulator[]
}

export function EmulatorRanking(props: Props) {
  const { entries } = props
  const [isOpen, setIsOpen] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const shown = isOpen ? entries : entries.slice(0, ROWS)

  useListMotion(
    listRef,
    shown.map(({ emulator }) => emulator.id),
    'rows',
  )

  return (
    <List ref={listRef} surface="flat" className="overflow-hidden">
      {shown.map(({ emulator, ratings }, index) => (
        <RatedRow
          key={emulator.id}
          itemId={emulator.id}
          href={`/emulators/${emulator.address}`}
          place={index + 2}
          leading={<EmulatorLogo name={emulator.name} logo={emulator.logo} />}
          title={emulator.name}
          ratings={ratings}
          className={cn(!isOpen && index >= PHONE_ROWS && 'max-sm:hidden')}
        />
      ))}
      {entries.length > PHONE_ROWS && (
        <li className={cn('p-1.5', entries.length <= ROWS && 'sm:hidden')}>
          <Button
            variant="ghost"
            isFullWidth
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? 'Show fewer' : `Show all ${entries.length + 1}`}
            <ChevronDown
              aria-hidden
              className={cn('transition-transform', isOpen && 'rotate-180')}
            />
          </Button>
        </li>
      )}
    </List>
  )
}
