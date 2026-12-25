'use client'

import { BrandFilter, CatalogPage } from '@/app/admin/components/catalog'
import { getDeleteNote } from '@/app/admin/utils'
import { CpuSortFieldSchema } from '@/features/hardware/cpu/shared/cpu.schemas'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'
import { PROCESSOR_KINDS, type ProcessorKind } from './processor-kinds'
import { ProcessorForm } from './ProcessorForm'

const SORTS = [
  { value: 'brand:asc', label: 'Brand' },
  { value: 'modelName:asc', label: 'Model' },
  { value: 'pcListings:desc', label: 'Most reports' },
  { value: 'pcListings:asc', label: 'Fewest reports' },
]

interface Props {
  kind: ProcessorKind
}

/** CPUs and GPUs of PC Compatibility Reports. */
export function ProcessorsAdminPage(props: Props) {
  const { title, noun } = PROCESSOR_KINDS[props.kind]
  const isCpu = props.kind === 'cpu'
  const table = useAdminTable({
    sortFields: CpuSortFieldSchema.options,
    defaultSortField: 'brand',
    defaultSortDirection: 'asc',
  })
  const { brandId } = table.additionalParams
  const utils = api.useUtils()
  const input = {
    search: table.debouncedSearch.trim() || undefined,
    sortField: table.sortField ?? undefined,
    sortDirection: table.sortDirection ?? undefined,
    limit: table.limit,
    page: table.page,
    brandId: brandId || undefined,
  }
  const cpusQuery = api.cpus.get.useQuery(input, {
    enabled: isCpu,
    placeholderData: (previous) => previous,
  })
  const gpusQuery = api.gpus.get.useQuery(input, {
    enabled: !isCpu,
    placeholderData: (previous) => previous,
  })
  const cpuStats = api.cpus.stats.useQuery(undefined, { enabled: isCpu })
  const gpuStats = api.gpus.stats.useQuery(undefined, { enabled: !isCpu })
  const deleteCpu = api.cpus.delete.useMutation()
  const deleteGpu = api.gpus.delete.useMutation()
  const query = isCpu ? cpusQuery : gpusQuery
  const stats = isCpu ? cpuStats : gpuStats

  return (
    <CatalogPage
      title={title}
      noun={noun}
      facts={
        stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: title },
              { value: stats.data?.withListings, label: 'with reports' },
              { value: stats.data?.withoutListings, label: 'without reports' },
            ]
      }
      entries={isCpu ? cpusQuery.data?.cpus : gpusQuery.data?.gpus}
      query={query}
      pagination={query.data?.pagination}
      table={table}
      sortFields={CpuSortFieldSchema.options}
      sorts={SORTS}
      searchLabel={`Search ${title}`}
      filters={
        <BrandFilter
          category={props.kind}
          value={brandId}
          onChange={(id) => table.setAdditionalParam('brandId', id)}
        />
      }
      isFiltered={Boolean(brandId)}
      renderRow={(processor) => ({
        title: brandedName(processor),
        count: formatCountLabel('report', processor.pcListingCount),
      })}
      deleteNote={getDeleteNote(noun)}
      isInUse={(processor) => processor.pcListingCount > 0}
      remove={(processor) =>
        isCpu
          ? deleteCpu.mutateAsync({ id: processor.id })
          : deleteGpu.mutateAsync({ id: processor.id })
      }
      refresh={() => (isCpu ? utils.cpus.invalidate() : utils.gpus.invalidate())}
      renderForm={(control) => (
        <ProcessorForm key={control.entry?.id ?? 'new'} kind={props.kind} control={control} />
      )}
    />
  )
}
