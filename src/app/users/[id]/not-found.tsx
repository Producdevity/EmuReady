import Link from 'next/link'
import { Button, NoticePage } from '@/components/ui'

export default function UserNotFound() {
  return (
    <NoticePage title="User not found" detail="The account was deleted, or the address is wrong.">
      <Button asChild>
        <Link href="/">Go home</Link>
      </Button>
    </NoticePage>
  )
}
