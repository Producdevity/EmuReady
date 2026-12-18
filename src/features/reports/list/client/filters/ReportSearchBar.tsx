'use client'

import { Search } from 'lucide-react'
import { type ChangeEvent } from 'react'
import { Input } from '@/components/ui'

interface Props {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

export function ReportSearchBar(props: Props) {
  return (
    <Input
      leftIcon={<Search className="w-5 h-5" />}
      type="search"
      aria-label="Search reports"
      placeholder={props.placeholder}
      value={props.value}
      onChange={(ev: ChangeEvent<HTMLInputElement>) => props.onChange(ev.target.value)}
    />
  )
}
