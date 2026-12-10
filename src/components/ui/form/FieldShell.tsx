import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type FieldSize = 'sm' | 'md'

interface Props {
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  className?: string
  children: ReactNode
}

/** The shared border, icons and states of text fields, text areas and selects. */
export function FieldShell(props: Props) {
  return (
    <div
      className={cn(
        'relative flex w-full items-center rounded-xl border border-gray-300 bg-white text-gray-900 shadow-sm transition-colors focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500 has-[:is(input,select,textarea):disabled]:opacity-60 has-aria-invalid:border-red-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:has-aria-invalid:border-red-500',
        props.className,
      )}
    >
      {props.leftIcon && (
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500 dark:text-gray-400">
          {props.leftIcon}
        </span>
      )}
      {props.children}
      {props.rightIcon && (
        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 dark:text-gray-400">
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

/** iOS zooms the page when a focused field has text below 16px, so touch devices get `text-base`. */
export function getFieldControlClassName(style: ControlStyle) {
  return cn(
    'w-full min-w-0 rounded-[inherit] bg-transparent px-3 outline-none placeholder:text-gray-500 disabled:cursor-not-allowed pointer-coarse:min-h-11 pointer-coarse:text-base dark:placeholder:text-gray-400',
    style.size === 'sm' ? 'min-h-8 py-1 text-sm' : 'min-h-10 py-2 text-base',
    style.hasLeftIcon && 'pl-10',
    style.hasRightIcon && 'pr-10',
  )
}
