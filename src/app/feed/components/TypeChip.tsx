'use client'

import { cn } from '@/lib/utils'

interface Props {
  active: boolean
  onClick: () => void
  label: string
  icon?: React.ReactNode
}

export function TypeChip(props: Props) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all',
        props.active
          ? 'bg-white text-gray-900 shadow-md dark:bg-gray-800 dark:text-gray-100'
          : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-300',
      )}
    >
      {props.icon}
      <span>{props.label}</span>
    </button>
  )
}
