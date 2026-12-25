import { Autocomplete } from '@/components/ui'
import { useBrandOptions } from './useBrandOptions'

interface Props {
  category?: 'cpu' | 'gpu'
  value: string | undefined
  onChange: (brandId: string) => void
}

export function BrandFilter(props: Props) {
  return (
    <Autocomplete
      aria-label="Brand"
      value={props.value}
      onChange={(brandId) => props.onChange(brandId ?? '')}
      options={useBrandOptions(props.category)}
      placeholder="All brands"
      searchPlaceholder="Search brands"
      className="min-w-44 flex-1"
    />
  )
}
