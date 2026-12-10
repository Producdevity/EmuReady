import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { getGpuLabel } from '../../shared/gpu-format'
import { type GpuSummary } from '../../shared/gpu.types'

export function toGpuOption(gpu: GpuSummary): SelectOption {
  return {
    id: gpu.id,
    name: getGpuLabel(gpu),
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
