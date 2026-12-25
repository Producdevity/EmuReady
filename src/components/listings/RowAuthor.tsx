import Link from 'next/link'
import { BannedUserBadge, VerifiedDeveloperBadge } from '@/components/ui'

interface Props {
  author: { id: string; name: string | null; isBanned: boolean } | null
  isVerifiedDeveloper: boolean
}

export function RowAuthor(props: Props) {
  const { author } = props
  if (!author) return <span className="text-soft">Anonymous</span>
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Link
        href={`/users/${author.id}`}
        className="relative z-1 line-clamp-2 min-w-0 wrap-anywhere hover:text-accent hover:underline"
      >
        {author.name ?? 'Anonymous'}
      </Link>
      {props.isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" className="shrink-0" />}
      <BannedUserBadge
        isBanned={author.isBanned}
        label="BANNED"
        tooltip="This user has been banned"
      />
    </span>
  )
}
