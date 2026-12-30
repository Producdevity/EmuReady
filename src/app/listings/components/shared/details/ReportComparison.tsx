'use client'

import { List } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { ReportComparisonRow } from './ReportComparisonRow'
import { type useOwnDevice } from './useOwnDevice'

interface Props {
  gameId: string
  deviceId: string
  own: ReturnType<typeof useOwnDevice>
  sentRatings?: RouterOutput['reportRatings']['counts']
}

export function ReportComparison(props: Props) {
  const { gameId, deviceId, own } = props

  return (
    <List className="empty:hidden">
      <ReportComparisonRow
        gameId={gameId}
        deviceId={deviceId}
        place={own.match === 'device' ? 'your device' : 'this device'}
        sentRatings={props.sentRatings}
      />
      {own.other && (
        <ReportComparisonRow
          gameId={gameId}
          deviceId={own.other.id}
          place={`your ${own.other.name}`}
          isShownWithoutReports
        />
      )}
    </List>
  )
}
