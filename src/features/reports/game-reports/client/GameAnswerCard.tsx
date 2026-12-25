import { Card } from '@/components/ui'
import { type GameAnswer } from '@/features/reports/game-reports/shared/game-answer.schemas'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { BestEmulator } from './BestEmulator'
import { BestReport } from './BestReport'
import { DeviceVerdict } from './DeviceVerdict'
import { type GameReportsState, type GameReportType } from './useGameReportsState'

interface Props {
  answer: GameAnswer
  type: GameReportType
  state: GameReportsState
}

export function GameAnswerCard(props: Props) {
  const { answer, type, state } = props
  const { emulator } = answer
  const isEmulatorShown = state.emulatorIds.length === 1 && state.emulatorIds[0] === emulator.id

  function handleEmulatorToggle() {
    state.setFilter('emulatorIds', isEmulatorShown ? [] : [emulator.id])
    filterAnalytics.select(type, 'emulator', isEmulatorShown ? [] : [emulator.name])
  }

  function handleAllDevices() {
    state.setFilter('deviceIds', [])
    filterAnalytics.select(type, 'device', [])
  }

  return (
    <Card className="grid divide-line max-desk:divide-y desk:grid-cols-3 desk:divide-x [&>*]:max-desk:py-5 [&>*]:max-desk:first:pt-0 [&>*]:max-desk:last:pb-0 [&>*]:desk:px-6 [&>*]:desk:first:pl-0 [&>*]:desk:last:pr-0">
      <DeviceVerdict
        answer={answer}
        type={type}
        onAllDevices={state.deviceIds.length > 0 ? handleAllDevices : undefined}
      />
      <BestEmulator
        emulator={emulator}
        answer={answer}
        isShownOnly={isEmulatorShown}
        onToggle={handleEmulatorToggle}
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
