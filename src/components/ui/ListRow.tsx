import Link, { type LinkProps } from 'next/link'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  title: ReactNode
  detail?: ReactNode
  leading?: ReactNode
  trailing?: ReactNode
  href?: LinkProps['href']
  onClick?: () => void
  isSelected?: boolean
  /** False keeps the scroll position when the link stays on the page. */
  scroll?: boolean
}

export function ListRow(props: Props) {
  const isPressable = Boolean(props.href || props.onClick)
  const content = (
    <>
      {props.leading}
      <span className="min-w-0 flex-1 large-text:min-w-2/3">
        <span className="block font-semibold wrap-anywhere">{props.title}</span>
        {props.detail && <span className="block text-sm text-soft">{props.detail}</span>}
      </span>
      {props.trailing && (
        <span className="ml-auto contents large-text:flex large-text:items-center large-text:gap-3.5">
          {props.trailing}
        </span>
      )}
    </>
  )
  const className = cn(
    'flex min-h-16 w-full items-center gap-3.5 rounded-[inherit] px-4 py-3 text-left desk:px-5 large-text:flex-wrap',
    isPressable && 'cursor-pointer active:pressed-row active:opacity-100',
    isPressable && !props.isSelected && 'hover:bg-accent/5',
    props.isSelected && 'pressed-row text-accent',
  )

  return (
    <li className="first:rounded-t-[inherit] last:rounded-b-[inherit]">
      {props.href ? (
        <Link
          href={props.href}
          scroll={props.scroll}
          onClick={props.onClick}
          aria-current={props.isSelected ? 'page' : undefined}
          className={className}
        >
          {content}
        </Link>
      ) : props.onClick ? (
        <button
          type="button"
          onClick={props.onClick}
          aria-pressed={props.isSelected}
          className={className}
        >
          {content}
        </button>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  )
}
