import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface Props extends ComponentProps<'ul'> {
  /** `flat` is for long lists, where a shadow under every section is too much. */
  surface?: 'card' | 'flat'
}

export function List(props: Props) {
  const { surface, className, ...listProps } = props

  return (
    <ul
      {...listProps}
      className={cn(
        'inset-lines',
        surface === 'flat' ? 'rounded-list bg-surface' : 'rounded-card bg-card-face shadow-raised',
        className,
      )}
    />
  )
}
