import { type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { getLoadErrorReason } from '@/lib/trpc-client-errors'
import { cn } from '@/lib/utils'
import { OfflineNotice } from './OfflineNotice'
import { ResultsMessage } from './ResultsMessage'

interface Query {
  isError: boolean
  error: unknown
  isPlaceholderData: boolean
  fetchStatus: 'fetching' | 'paused' | 'idle'
  dataUpdatedAt: number
  refetch: () => unknown
}

interface Props {
  query: Query
  /** For messages, such as "Games". */
  subject: string
  hasData: boolean
  skeleton: ReactNode
  /** The results, or what to show when there are none. */
  children: ReactNode
}

/** Results in every state of the connection. The filters stay usable in each of them. */
export function ResultsArea(props: Props) {
  const { query, subject, hasData } = props
  const isOffline = query.fetchStatus === 'paused'
  const retry = () => void query.refetch()

  if (!hasData) {
    if (query.isError) {
      return (
        <ResultsMessage
          title={`${subject} could not be loaded`}
          detail={`${getLoadErrorReason(query.error)} Your filters stay set.`}
        >
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </ResultsMessage>
      )
    }
    if (isOffline) {
      return (
        <ResultsMessage
          title="No internet connection"
          detail="Your filters stay set. The list loads when the connection is back."
        />
      )
    }
    return (
      <div aria-busy>
        <span className="sr-only">Loading</span>
        {props.skeleton}
      </div>
    )
  }

  const isReloading = query.isPlaceholderData && !isOffline

  return (
    <div aria-busy={isReloading} className="relative">
      {isOffline && <OfflineNotice loadedAt={query.dataUpdatedAt} onRetry={retry} />}
      <span
        aria-hidden
        className={cn(
          'absolute inset-x-0 -top-3 h-1 overflow-hidden rounded-full bg-well opacity-0 shadow-sunken transition-opacity',
          isReloading && 'opacity-100 delay-200',
        )}
      >
        {isReloading && (
          <span className="block h-full w-1/3 animate-loading-line rounded-full bg-fill" />
        )}
      </span>
      <div
        className={cn(
          'transition-opacity duration-200',
          isReloading && 'pointer-events-none opacity-50 delay-200',
        )}
      >
        {props.children}
      </div>
    </div>
  )
}
