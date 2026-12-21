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
        'flex items-center gap-3 rounded-lg p-2 text-left outline-none hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-gray-700 dark:focus-visible:bg-gray-700',
        className,
      )}
    />
  )
}
