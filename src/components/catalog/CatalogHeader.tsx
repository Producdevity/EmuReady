import { Search } from 'lucide-react'
import { Input } from '@/components/ui'

interface Props {
  title: string
  detail: string | undefined
  searchLabel: string
  search: string
  onSearch: (text: string) => void
}

export function CatalogHeader(props: Props) {
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3.5">
      <div className="mr-auto">
        <h1 className="text-title">{props.title}</h1>
        <p className="mt-0.5 min-h-6 text-soft tabular-nums">{props.detail}</p>
      </div>
      <Input
        type="search"
        aria-label={props.searchLabel}
        placeholder={props.searchLabel}
        value={props.search}
        onChange={(event) => props.onSearch(event.target.value)}
        leftIcon={<Search className="size-5" />}
        className="w-full desk:w-105"
      />
    </header>
  )
}
