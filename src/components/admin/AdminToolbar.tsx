import { Search } from 'lucide-react'
import { type ReactNode } from 'react'
import { Input } from '@/components/ui'
import { cn } from '@/lib/utils'

interface Props {
  search?: {
    value: string
    onChange: (value: string) => void
    /** Names the field and shows inside it. */
    label: string
  }
  children?: ReactNode
  className?: string
}

export function AdminToolbar(props: Props) {
  return (
    <div
      className={cn('mb-4.5 flex flex-wrap items-center gap-3.5 max-sm:*:grow', props.className)}
    >
      {props.search && (
        <Input
          type="search"
          aria-label={props.search.label}
          placeholder={props.search.label}
          value={props.search.value}
          onChange={(event) => props.search?.onChange(event.target.value)}
          leftIcon={<Search className="size-5" />}
          className="w-auto flex-[1_1_15rem]"
        />
      )}
      {props.children}
    </div>
  )
}
