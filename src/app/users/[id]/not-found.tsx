import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { NoticePage } from '@/components/ui/NoticePage'

export default function UserNotFound() {
  return (
    <NoticePage title="User not found" detail="The account was deleted, or the address is wrong.">
      <Button asChild>
        <Link href="/">Go home</Link>
      </Button>
    </NoticePage>
  )
}
