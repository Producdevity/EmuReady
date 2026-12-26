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

/** What all reports for the game say, on the device of this report and on the viewer's own. */
export function ReportComparison(props: Props) {
  const { gameId, deviceId, own } = props

  return (
    <List className="empty:hidden">
      <ReportComparisonRow
        gameId={gameId}
        deviceId={deviceId}
        place={own.match === 'device' ? 'my device' : 'this device'}
        sentRatings={props.sentRatings}
      />
      {own.other && (
        <ReportComparisonRow
          gameId={gameId}
          deviceId={own.other.id}
          place={`my ${own.other.name}`}
          isShownWithoutReports
        />
      )}
    </List>
  )
}
