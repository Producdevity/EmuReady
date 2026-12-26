import { countEmulators, type SystemRanking } from '@/app/emulators/emulator-ranking'
import { formatCountLabel } from '@/utils/text'
import { EmulatorRanking } from './EmulatorRanking'
import { LeadEmulator } from './LeadEmulator'
import { UnratedEmulators } from './UnratedEmulators'

/** With a short ranking they stand under it, beside the first emulator. */
const SHORT_RANKING = 3

interface Props {
  ranking: SystemRanking
  /** Null for the results of all devices. */
  deviceName: string | null
}

export function SystemSection(props: Props) {
  const { ranking, deviceName } = props
  const { ranked, unrated } = ranking
  const [first, ...others] = ranked
  const isWithoutOwnReports = deviceName !== null && ranking.isFromAllDevices && first !== undefined
  const titleId = `${ranking.anchor}-title`
  const unratedEmulators = unrated.length > 0 && (
    <UnratedEmulators
      emulators={unrated}
      label={deviceName && !ranking.isFromAllDevices ? `No reports on ${deviceName}` : 'No reports'}
    />
  )
  const isShort = others.length < SHORT_RANKING

  return (
    <section
      id={ranking.anchor}
      aria-labelledby={titleId}
      className="scroll-mt-16 desk:scroll-mt-2"
    >
      <h2 id={titleId} className="text-section">
        {ranking.system.name}
      </h2>
      <p className="mb-4 text-soft">
        {isWithoutOwnReports
          ? `No reports on ${deviceName}. Results from all devices.`
          : formatCountLabel('emulator', countEmulators(ranking))}
      </p>
      {first ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[20rem_minmax(0,1fr)] xl:gap-5">
          <LeadEmulator entry={first} games={ranking.bestGames} />
          <div className="grid min-w-0 content-start gap-3.5">
            {others.length > 0 && <EmulatorRanking entries={others} />}
            {isShort && unratedEmulators}
          </div>
        </div>
      ) : null}
      {(!first || !isShort) && unratedEmulators}
    </section>
  )
}
