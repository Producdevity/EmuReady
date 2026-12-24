import { ExternalLink } from 'lucide-react'
import Link from 'next/link'

interface Props {
  userId: string
  name: string | null
}

export function AdminUserLink(props: Props) {
  return (
    <Link
      href={`/admin/users?userId=${props.userId}`}
      className="inline-flex items-center gap-1 text-accent hover:underline"
    >
      {props.name ?? 'Unknown User'}
      <ExternalLink aria-hidden className="size-3.5" />
    </Link>
  )
}
