import { useEffect } from 'react'
import { countEmulators, type SystemRanking } from '@/app/emulators/emulator-ranking'
import { useActiveSection } from '@/app/emulators/useActiveSection'
import { CatalogRail, type RailItem } from '@/components/catalog/CatalogRail'
import { decodeText } from '@/features/reports/shared/address-params'
import { scrollToElement } from '@/utils/scroll-to-element'
import { getShortSystemName } from '@/utils/systems-label'
import { SingleEmulators } from './SingleEmulators'
import { SystemSection } from './SystemSection'

const SINGLE_ID = 'one-emulator'

interface Props {
  rankings: readonly SystemRanking[]
  /** Null for the results of all devices. */
  deviceName: string | null
}

export function SystemRankings(props: Props) {
  const several = props.rankings.filter((ranking) => countEmulators(ranking) > 1)
  const single = props.rankings.filter((ranking) => countEmulators(ranking) === 1)
  const items: RailItem[] = several.map((ranking) => ({
    id: ranking.anchor,
    label: ranking.system.name,
    shortLabel: getShortSystemName(ranking.system.name),
    count: countEmulators(ranking),
    href: `#${ranking.anchor}`,
  }))
  if (single.length > 0) {
    items.push({
      id: SINGLE_ID,
      label: 'Systems with one emulator',
      shortLabel: 'One emulator',
      count: single.length,
      href: `#${SINGLE_ID}`,
    })
  }

  const { activeId, holdSection } = useActiveSection(items.map((item) => item.id))

  // The rows were not there yet when the browser looked for the part in the address.
  useEffect(() => {
    const anchor = decodeText(window.location.hash.slice(1))
    if (anchor) document.getElementById(anchor)?.scrollIntoView()
  }, [])

  function show(id: string) {
    holdSection(id)
    window.history.replaceState(null, '', `#${id}`)
    scrollToElement(document.getElementById(id), 'start')
  }

  return (
    <div className="grid grid-cols-1 items-start gap-x-7 gap-y-2 desk:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14.75rem_minmax(0,1fr)] xl:gap-x-10">
      <CatalogRail
        label="Systems"
        items={items}
        activeId={activeId}
        current="location"
        onPick={show}
        className="sticky top-(--header-height) z-20 -mx-(--page-side) bg-linear-to-b from-ground from-80% px-(--page-side) py-2.5 desk:top-[calc(var(--header-height)+1rem)] desk:mx-0 desk:h-[calc(100dvh-var(--header-height)-2rem)] desk:bg-none desk:p-0"
      />
      <div className="min-w-0 space-y-10 desk:space-y-13">
        <p className="mb-5 text-soft">
          Percentages show reports rated Great or better. Emulators with few reports rank lower.
        </p>
        {several.map((ranking) => (
          <SystemSection key={ranking.system.id} ranking={ranking} deviceName={props.deviceName} />
        ))}
        {single.length > 0 && (
          <SingleEmulators id={SINGLE_ID} rankings={single} deviceName={props.deviceName} />
        )}
      </div>
    </div>
  )
}
