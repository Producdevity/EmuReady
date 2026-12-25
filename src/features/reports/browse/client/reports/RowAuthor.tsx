import Link from 'next/link'
import { BannedUserBadge, VerifiedDeveloperBadge } from '@/components/ui'
import { type ReportRow } from './report-row'

interface Props {
  report: ReportRow
}

export function RowAuthor(props: Props) {
  const { author, isVerifiedDeveloper } = props.report
  if (!author) return <span className="text-soft">Anonymous</span>
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Link
        href={`/users/${author.id}`}
        className="relative z-1 truncate hover:text-accent hover:underline"
      >
        {author.name ?? 'Anonymous'}
      </Link>
      {isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" />}
      <BannedUserBadge
        isBanned={author.isBanned}
        label="BANNED"
        tooltip="This user has been banned"
      />
    </span>
  )
}
