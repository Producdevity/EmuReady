import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { type CpuSummary } from '@/features/hardware/cpu/shared/cpu.types'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'

export function toCpuOption(cpu: CpuSummary): SelectOption {
  return {
    id: cpu.id,
    name: brandedName(cpu),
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
