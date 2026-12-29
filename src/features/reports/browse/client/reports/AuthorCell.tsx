import Link from 'next/link'
import { useRef, useState } from 'react'
import {
  BannedUserBadge,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  VerifiedDeveloperBadge,
} from '@/components/ui'
import type { ReportRow } from './report-row'

interface Props {
  report: Pick<ReportRow, 'author' | 'isVerifiedDeveloper'>
}

export function AuthorCell(props: Props) {
  const nameRef = useRef<HTMLAnchorElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const { author, isVerifiedDeveloper } = props.report
  if (!author) return <span className="text-soft">Anonymous</span>
  const name = author.name ?? 'Anonymous'

  function showWhenCut(shouldOpen: boolean) {
    const link = nameRef.current
    setIsOpen(shouldOpen && link !== null && link.scrollWidth > link.clientWidth)
  }

  return (
    <span className="block min-w-0">
      <span className="flex items-center gap-1">
        <Tooltip open={isOpen} onOpenChange={showWhenCut}>
          <TooltipTrigger asChild>
            <Link
              ref={nameRef}
              href={`/users/${author.id}`}
              className="relative z-1 truncate hover:text-accent hover:underline"
            >
              {name}
            </Link>
          </TooltipTrigger>
          <TooltipContent>{name}</TooltipContent>
        </Tooltip>
        {isVerifiedDeveloper && <VerifiedDeveloperBadge className="shrink-0" />}
      </span>
      <BannedUserBadge
        isBanned={author.isBanned}
        label="Banned"
        tooltip="This user has been banned"
      />
    </span>
  )
}
