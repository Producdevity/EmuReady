'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { type ComponentProps } from 'react'
import { MultiSelect } from '@/components/ui/form/MultiSelect'
import { api } from '@/lib/api'
import { toCpuOption, useCpuOptions } from '../hooks/useCpuOptions'

type Props = Omit<ComponentProps<typeof MultiSelect>, 'options' | 'selectedOptions'>

export default function CpuMultiSelect(props: Props) {
  const selectedQuery = api.cpus.getByIds.useQuery(
    { ids: props.value },
    { enabled: props.value.length > 0, placeholderData: keepPreviousData },
  )

  return (
    <MultiSelect
      {...props}
      options={useCpuOptions()}
      selectedOptions={selectedQuery.data?.map(toCpuOption)}
    />
  )
}
