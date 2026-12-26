import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type FieldSize = 'sm' | 'md' | 'lg'

interface Props {
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  className?: string
  children: ReactNode
}

export function FieldShell(props: Props) {
  return (
    <div
      className={cn(
        'relative flex w-full items-center rounded-field bg-well text-ink shadow-sunken contrast-line focus-within:ring-[2.5px] focus-within:ring-accent has-[:is(input,select,textarea):disabled]:bg-ink/5 has-[:is(input,select,textarea):disabled]:text-soft has-[:is(input,select,textarea):disabled]:shadow-none has-aria-invalid:ring-2 has-aria-invalid:ring-danger',
        props.className,
      )}
    >
      {props.leftIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-soft">
          {props.leftIcon}
        </span>
      )}
      {props.children}
      {props.rightIcon && (
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-soft">
          {props.rightIcon}
        </span>
      )}
    </div>
  )
}

interface ControlStyle {
  size?: FieldSize
  hasLeftIcon?: boolean
  hasRightIcon?: boolean
}

const controlSizes: Record<FieldSize, string> = {
  sm: 'min-h-10 py-1.5 text-[0.9375rem]',
  md: 'min-h-12 py-2.5 text-base',
  lg: 'min-h-15 py-3 text-lg',
}

/** iOS zooms the page when a focused field has text below 16px, so touch devices get `text-base`. */
export function getFieldControlClassName(style: ControlStyle) {
  const size = style.size ?? 'md'

  return cn(
    'w-full min-w-0 rounded-[inherit] bg-transparent px-4 font-medium text-ellipsis outline-none placeholder:text-soft disabled:cursor-not-allowed',
    controlSizes[size],
    size === 'sm' && 'pointer-coarse:min-h-11 pointer-coarse:text-base',
    style.hasLeftIcon && 'pl-11.5',
    style.hasRightIcon && 'pr-11.5',
  )
}
