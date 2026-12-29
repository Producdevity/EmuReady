import { type PropsWithChildren } from 'react'
import { cn } from '@/lib/utils'

interface Props extends PropsWithChildren {
  className?: string
}

export function CodeBlock(props: Props) {
  return (
    <pre
      className={cn(
        'rounded-field bg-well px-4 py-3.5 font-mono text-sm wrap-anywhere whitespace-pre-wrap shadow-sunken',
        props.className,
      )}
    >
      <code>{props.children}</code>
    </pre>
  )
}
