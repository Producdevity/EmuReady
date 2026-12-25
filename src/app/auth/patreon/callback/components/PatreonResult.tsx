import Link from 'next/link'
import { Button, LoadingSpinner, NoticePage } from '@/components/ui'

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
    <NoticePage title={TITLES[props.status]} detail={props.detail}>
      {props.status === 'pending' ? (
        <LoadingSpinner />
      ) : (
        <Button asChild>
          <Link href="/downloads" replace>
            View downloads
          </Link>
        </Button>
      )}
    </NoticePage>
  )
}
