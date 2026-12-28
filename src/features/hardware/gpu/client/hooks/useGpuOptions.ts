import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { type GpuSummary } from '@/features/hardware/gpu/shared/gpu.types'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'

export function toGpuOption(gpu: GpuSummary): SelectOption {
  return {
    id: gpu.id,
    name: brandedName(gpu),
    badgeName: gpu.modelName,
  }
}

export function useGpuOptions(): RemoteOptions<SelectOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.gpus.options),
    loadPage: async (input) => {
      const page = await utils.client.gpus.options.query(input)
      return { options: page.gpus.map(toGpuOption), hasMore: page.hasMore }
    },
  }
}
