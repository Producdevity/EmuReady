'use client'

import Link from 'next/link'
import { Button, NoticePage } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { SiteSearchField } from '@/features/games/search/client/SiteSearchField'

interface Props {
  title: string
  detail: string
}

/** For an address that leads nowhere. */
export function NotFoundNotice(props: Props) {
  return (
    <NoticePage
      leading={<p className="mb-1 text-hero text-soft tabular-nums">404</p>}
      title={props.title}
      detail={props.detail}
    >
      <SiteSearchField location="not_found" results="inline" className="mb-2 w-full" />
      <Button asChild>
        <Link href="/games">View games</Link>
      </Button>
      {Object.values(REPORT_KINDS).map((kind) => (
        <Button key={kind.path} asChild variant="secondary">
          <Link href={kind.path}>{`${kind.label}s`}</Link>
        </Button>
      ))}
    </NoticePage>
  )
}
