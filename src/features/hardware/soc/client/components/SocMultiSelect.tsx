'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { type ComponentProps } from 'react'
import { MultiSelect } from '@/components/ui/form/MultiSelect'
import { toSocOption, useSocOptions } from '@/features/hardware/soc/client/hooks/useSocOptions'
import { api } from '@/lib/api'

type Props = Omit<ComponentProps<typeof MultiSelect>, 'options' | 'selectedOptions'>

export default function SocMultiSelect(props: Props) {
  const selectedQuery = api.socs.getByIds.useQuery(
    { ids: props.value },
    { enabled: props.value.length > 0, placeholderData: keepPreviousData },
  )

  return (
    <MultiSelect
      {...props}
      options={useSocOptions()}
      selectedOptions={selectedQuery.data?.map(toSocOption)}
    />
  )
}
