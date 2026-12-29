import Link from 'next/link'
import { cn } from '@/lib/utils'
import { type AdminRowTitle } from './admin-table.types'

interface Props {
  title: AdminRowTitle
}

export function AdminRowTitleCell(props: Props) {
  const { title, detail, leading, href, onOpen } = props.title
  const className = 'group flex min-w-0 items-center gap-3 rounded-lg text-left'
  const content = (
    <>
      {leading}
      <span className="min-w-0">
        <span
          className={cn(
            'block font-semibold wrap-anywhere',
            (href || onOpen) && 'group-hover:text-accent',
          )}
        >
          {title}
        </span>
        {detail && <span className="block text-sm wrap-anywhere text-soft">{detail}</span>}
      </span>
    </>
  )

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    )
  }

  return onOpen ? (
    <button type="button" onClick={onOpen} className={cn(className, 'cursor-pointer')}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  )
}
