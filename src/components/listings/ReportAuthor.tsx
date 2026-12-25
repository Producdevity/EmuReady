import Link from 'next/link'
import { BannedUserBadge } from '@/components/ui/BannedUserBadge'

interface Props {
  author: { id: string; name: string | null; isBanned: boolean } | null
}

export function ReportAuthor(props: Props) {
  const author = props.author
  if (!author) return <span className="text-soft">Anonymous</span>

  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Link
        href={`/users/${author.id}`}
        className="-my-1 min-w-0 py-1 wrap-anywhere text-accent hover:underline"
      >
        {author.name ?? 'Anonymous'}
      </Link>
      <BannedUserBadge
        isBanned={author.isBanned}
        label="BANNED"
        tooltip="This user has been banned"
      />
    </span>
  )
}
