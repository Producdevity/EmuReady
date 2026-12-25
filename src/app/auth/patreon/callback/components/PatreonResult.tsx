import Link from 'next/link'
import { Button, Card, LoadingSpinner } from '@/components/ui'

const TITLES = {
  pending: 'Connecting Patreon',
  success: 'Patreon is connected',
  error: 'Patreon could not be connected',
}

interface Props {
  status: keyof typeof TITLES
  detail?: string
}

export function PatreonResult(props: Props) {
  return (
    <div className="page-width flex justify-center py-12 desk:py-24">
      <Card className="flex w-full max-w-md flex-col items-center gap-5 py-8 text-center">
        <div aria-live="polite">
          <h1 className="text-title">{TITLES[props.status]}</h1>
          {props.detail && <p className="mt-2 text-soft">{props.detail}</p>}
        </div>
        {props.status === 'pending' ? (
          <LoadingSpinner size="lg" />
        ) : (
          <Button asChild>
            <Link href="/downloads" replace>
              View downloads
            </Link>
          </Button>
        )}
      </Card>
    </div>
  )
}
