import { Search } from 'lucide-react'
import { Input, SegmentedControl } from '@/components/ui'
import { type useCatalogUrl } from './useCatalogUrl'

const ORDER_OPTIONS = [
  { value: 'name', label: 'A to Z' },
  { value: 'reports', label: 'Most reports' },
] as const

interface Props {
  label: string
  placeholder: string
  catalog: Pick<ReturnType<typeof useCatalogUrl>, 'search' | 'setSearch' | 'order' | 'setOrder'>
}

export function CatalogControls(props: Props) {
  const { search, setSearch, order, setOrder } = props.catalog

  return (
    <div className="flex flex-wrap gap-3.5">
      <Input
        type="search"
        aria-label={props.label}
        placeholder={props.placeholder}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        leftIcon={<Search className="size-5" />}
        className="flex-[1_1_15rem]"
      />
      <SegmentedControl
        label="Order"
        options={ORDER_OPTIONS}
        value={order}
        onChange={setOrder}
        className="max-sm:w-full"
      />
    </div>
  )
}
