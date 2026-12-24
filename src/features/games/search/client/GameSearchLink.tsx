import Link from 'next/link'
import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type Props = ComponentProps<typeof Link>

export function GameSearchLink(props: Props) {
  const { className, ...rest } = props

  return (
    <Link
      {...rest}
      prefetch={false}
      className={cn(
        'flex min-h-13.5 items-center gap-3 rounded-lg p-2 text-left hover:bg-accent/5 focus-visible:bg-accent/5 focus-visible:-outline-offset-3',
        className,
      )}
    />
  )
}
