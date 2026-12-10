'use client'

import { PAGE_SIZE_OPTIONS, type PageSizeOption } from '@/data/constants'
import { cn } from '@/lib/utils'
import { Select } from './form'

const choices = PAGE_SIZE_OPTIONS.map((size) => ({ value: `${size}`, label: `${size}` }))

interface Props {
  value: number
  onChange: (value: PageSizeOption) => void
  disabled?: boolean
  className?: string
}

export function PageSizeSelector(props: Props) {
  function handleChange(value: string) {
    const size = PAGE_SIZE_OPTIONS.find((option) => `${option}` === value)
    if (size) props.onChange(size)
  }

  return (
    <div
      className={cn(
        'flex items-center gap-2 text-sm whitespace-nowrap text-gray-600 dark:text-gray-400',
        props.className,
      )}
    >
      <span aria-hidden="true">Show</span>
      <Select
        label="Items per page"
        hideLabel
        size="sm"
        className="w-20"
        options={choices}
        value={`${props.value}`}
        onChange={handleChange}
        disabled={props.disabled}
      />
      <span aria-hidden="true">per page</span>
    </div>
  )
}
