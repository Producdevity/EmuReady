import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { getCpuLabel } from '../../shared/cpu-format'
import { type CpuSummary } from '../../shared/cpu.types'

export function toCpuOption(cpu: CpuSummary): SelectOption {
  return {
    id: cpu.id,
    name: getCpuLabel(cpu),
    badgeName: cpu.modelName,
  }
}

export function useCpuOptions(): RemoteOptions<SelectOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.cpus.options),
    loadPage: async (input) => {
      const page = await utils.client.cpus.options.query(input)
      return { options: page.cpus.map(toCpuOption), hasMore: page.hasMore }
    },
  }
}
