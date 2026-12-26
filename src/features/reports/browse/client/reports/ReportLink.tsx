import Link from 'next/link'
import { cn } from '@/lib/utils'

interface Props {
  href: string
  className?: string
  children: string
}

/** The name of a row, which opens the report from anywhere in the row. */
export function ReportLink(props: Props) {
  return (
    <Link
      href={props.href}
      data-report-link
      className={cn(
        'outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-accent',
        props.className,
      )}
    >
      {props.children}
    </Link>
  )
}
