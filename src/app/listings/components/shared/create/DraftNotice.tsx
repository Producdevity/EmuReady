import { Button, LocalizedDate } from '@/components/ui'

interface Props {
  status: 'opened' | 'saved'
  savedAt: Date | undefined
  onDiscard: () => void
}

export function DraftNotice(props: Props) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-soft max-desk:-mt-2">
      <span className="mr-auto">
        {props.status === 'opened' && props.savedAt ? (
          <>
            Your draft of <LocalizedDate date={props.savedAt} format="day" /> is open again.
          </>
        ) : (
          'Draft saved in this browser.'
        )}
      </span>
      <Button variant="link" size="sm" className="px-0" onClick={props.onDiscard}>
        Discard draft
      </Button>
    </p>
  )
}
