'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { type ComponentProps } from 'react'
import { MultiSelect } from '@/components/ui/form/MultiSelect'
import { api } from '@/lib/api'
import { toDeviceOption, useDeviceOptions } from '../hooks/useDeviceOptions'

type Props = Omit<ComponentProps<typeof MultiSelect>, 'options' | 'selectedOptions'>

export default function DeviceMultiSelect(props: Props) {
  const selectedQuery = api.devices.getByIds.useQuery(
    { ids: props.value },
    { enabled: props.value.length > 0, placeholderData: keepPreviousData },
  )

  return (
    <MultiSelect
      {...props}
      options={useDeviceOptions()}
      selectedOptions={selectedQuery.data?.map(toDeviceOption)}
    />
  )
}
