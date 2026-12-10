'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { type ComponentProps } from 'react'
import { MultiSelect } from '@/components/ui/form/MultiSelect'
import { api } from '@/lib/api'
import { toGpuOption, useGpuOptions } from '../hooks/useGpuOptions'

type Props = Omit<ComponentProps<typeof MultiSelect>, 'options' | 'selectedOptions'>

export default function GpuMultiSelect(props: Props) {
  const selectedQuery = api.gpus.getByIds.useQuery(
    { ids: props.value },
    { enabled: props.value.length > 0, placeholderData: keepPreviousData },
  )

  return (
    <MultiSelect
      {...props}
      options={useGpuOptions()}
      selectedOptions={selectedQuery.data?.map(toGpuOption)}
    />
  )
}
