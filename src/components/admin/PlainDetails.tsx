import { type PropsWithChildren } from 'react'
import { DetailList } from '@/components/ui'
import { cn } from '@/lib/utils'

/** Turns a detail list into plain lines inside a card. */
export const plainDetailsClassName =
  '-mx-4 rounded-none bg-none shadow-none desk:-mx-6 [&>div]:px-4 desk:[&>div]:px-6'

interface Props extends PropsWithChildren {
  className?: string
}

/** Label and value lines inside a card, which already has a surface of its own. */
export function PlainDetails(props: Props) {
  return (
    <DetailList className={cn(plainDetailsClassName, props.className)}>{props.children}</DetailList>
  )
}
