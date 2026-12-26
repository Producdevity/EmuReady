import { Search } from 'lucide-react'
import { type ReactNode } from 'react'
import { Input } from '@/components/ui'

interface Props {
  search?: {
    value: string
    onChange: (value: string) => void
    /** Names the field and shows inside it. */
    label: string
  }
  children?: ReactNode
}

export function AdminToolbar(props: Props) {
  return (
    <div className="@container mb-4.5">
      <div className="flex flex-wrap items-center gap-3.5 @max-xl:*:grow @max-xl:[&:has(>:nth-child(3))>:first-child]:basis-full">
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
    </div>
  )
}
