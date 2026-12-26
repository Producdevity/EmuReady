import { Card } from '@/components/ui'
import { type GameAnswer } from '@/features/reports/game-reports/shared/game-answer.schemas'
import { type AnswerFilters } from './answer-filters'
import { BestEmulator } from './BestEmulator'
import { BestReport } from './BestReport'
import { DeviceVerdict } from './DeviceVerdict'

interface Props {
  answer: GameAnswer
  filters: AnswerFilters
}

export function GameAnswerCard(props: Props) {
  const { answer, filters } = props
  const { type } = filters
  const { emulator } = answer
  const isEmulatorShown = filters.emulatorIds.length === 1 && filters.emulatorIds[0] === emulator.id

  return (
    <Card className="grid grid-cols-1 divide-line max-desk:divide-y desk:grid-cols-3 desk:divide-x [&>*]:max-desk:py-5 [&>*]:max-desk:first:pt-0 [&>*]:max-desk:last:pb-0 [&>*]:desk:px-6 [&>*]:desk:first:pl-0 [&>*]:desk:last:pr-0">
      <DeviceVerdict
        answer={answer}
        type={type}
        onAllDevices={filters.deviceIds.length > 0 ? filters.onAllDevices : undefined}
      />
      <BestEmulator
        emulator={emulator}
        answer={answer}
        isShownOnly={isEmulatorShown}
        onToggle={() => filters.onEmulatorChange(isEmulatorShown ? null : emulator)}
      />
      {answer.report && (
        <BestReport
          report={answer.report}
          type={type}
          hasHardware={type === 'pc' || emulator.scope !== 'device'}
        />
      )}
    </Card>
  )
}
