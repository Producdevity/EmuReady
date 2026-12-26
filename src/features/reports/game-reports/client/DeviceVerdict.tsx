import { ReportFacts } from '@/components/listings/ReportFacts'
import { Button, Verdict } from '@/components/ui'
import { type GameAnswer } from '@/features/reports/game-reports/shared/game-answer.schemas'
import { type ListingType } from '@/schemas/common'
import { formatCountLabel } from '@/utils/text'
import { GameRatings } from './GameRatings'

interface Props {
  answer: GameAnswer
  type: ListingType
  /** Clears the device filter of the reports. Left out when none is set. */
  onAllDevices?: () => void
}

export function DeviceVerdict(props: Props) {
  const { answer, type, onAllDevices } = props
  const { device, scope, verdict, allDevices } = answer
  const everyDevice = `All devices: ${allDevices.label}, ${formatCountLabel('report', allDevices.total)}`

  return (
    <section className="flex min-w-0 flex-col items-start">
      <h2 className="text-sm text-soft">{verdictTitle(answer, type)}</h2>
      <Verdict label={verdict.label} rank={verdict.rank}>
        <span className="text-ink">
          <ReportFacts {...verdict} />
        </span>
      </Verdict>
      {device && scope !== 'device' && (
        <p className="text-soft">{`No reports on ${device.name}.`}</p>
      )}
      <GameRatings ratings={verdict.ratings} />
      {scope !== 'all' && (
        <p className="mt-auto pt-3 text-pretty tabular-nums">
          {onAllDevices ? (
            <Button variant="link" className="h-auto p-0" onClick={onAllDevices}>
              {everyDevice}
            </Button>
          ) : (
            <span className="text-soft">{everyDevice}</span>
          )}
        </p>
      )}
    </section>
  )
}

function verdictTitle({ device, scope }: GameAnswer, type: ListingType): string {
  if (type === 'pc') return 'On all graphics cards'
  if (device && scope === 'device') return `On ${device.name}`
  if (device?.chip && scope === 'chip') return `On ${device.chip}, the same chip`
  return 'On all devices'
}
