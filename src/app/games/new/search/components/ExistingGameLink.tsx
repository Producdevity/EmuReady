import { CheckCircle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'

interface Props {
  gameId: string
}

export function ExistingGameLink(props: Props) {
  return (
    <Button asChild variant="outline" className="w-full sm:flex-1">
      <Link href={`/games/${props.gameId}`}>
        <CheckCircle className="size-4" />
        Go to Existing Game
      </Link>
    </Button>
  )
}
