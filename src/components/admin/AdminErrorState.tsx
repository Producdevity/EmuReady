import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui'

interface Props {
  message: string
  onRetry: () => void
  title?: string
}

export function AdminErrorState(props: Props) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-12 text-center">
      <TriangleAlert aria-hidden className="mb-4 size-9 text-danger" strokeWidth={1.75} />
      <p className="text-lg font-semibold text-balance">
        {props.title ?? 'This page could not be loaded'}
      </p>
      <p className="mt-1 mb-5 max-w-md wrap-anywhere text-soft">{props.message}</p>
      <Button variant="secondary" onClick={props.onRetry}>
        Try again
      </Button>
    </div>
  )
}
