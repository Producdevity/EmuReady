import { Search } from 'lucide-react'
import { Input, SegmentedControl, Select } from '@/components/ui'
import { type CatalogControl } from './useCatalogUrl'

const MAX_SEGMENTS = 2

interface Props<TOrder extends string> {
  label: string
  placeholder: string
  catalog: CatalogControl<TOrder>
}

export function CatalogControls<TOrder extends string>(props: Props<TOrder>) {
  const { search, setSearch, orders, order, setOrder } = props.catalog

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
      {orders.length > MAX_SEGMENTS ? (
        <Select
          label="Order"
          hideLabel
          options={orders}
          value={order}
          onChange={setOrder}
          className="w-52 max-sm:w-full"
        />
      ) : (
        <SegmentedControl
          label="Order"
          options={orders}
          value={order}
          onChange={setOrder}
          className="max-sm:w-full"
        />
      )}
    </div>
  )
}
