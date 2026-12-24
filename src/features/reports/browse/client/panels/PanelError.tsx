import { Button } from '@/components/ui'

interface Props {
  /** What is missing, such as "Devices". */
  subject: string
  onRetry: () => void
}

export function PanelError(props: Props) {
  return (
    <div role="alert" className="px-4 py-2 desk:px-5">
      <p className="font-semibold">{`${props.subject} could not be loaded`}</p>
      <p className="mt-0.5 text-soft">The other filters still work.</p>
      <Button variant="secondary" size="sm" onClick={props.onRetry} className="mt-3.5">
        Try again
      </Button>
    </div>
  )
}
