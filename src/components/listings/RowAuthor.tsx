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
    <span className="min-w-0 wrap-anywhere">
      <Link href={`/users/${author.id}`} className="relative z-1 hover:text-accent hover:underline">
        {author.name ?? 'Anonymous'}
      </Link>{' '}
      {props.isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" className="align-middle" />}{' '}
      <BannedUserBadge
        isBanned={author.isBanned}
        label="BANNED"
        tooltip="This user has been banned"
      />
    </span>
  )
}
