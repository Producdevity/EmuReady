import { Search } from 'lucide-react'
import { Input } from '@/components/ui'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
}

export function PanelSearch(props: Props) {
  return (
    <Input
      type="search"
      aria-label={props.label}
      placeholder={props.label}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      leftIcon={<Search className="size-5" />}
      autoComplete="off"
    />
  )
}
