import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { getSocLabel } from '@/utils/soc-label'

type SocSummary = Pick<
  RouterOutput['socs']['options']['socs'][number],
  'id' | 'name' | 'manufacturer'
>

export function toSocOption(soc: SocSummary): SelectOption {
  return {
    id: soc.id,
    name: getSocLabel(soc),
    badgeName: soc.name,
  }
}

export function useSocOptions(): RemoteOptions<SelectOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.socs.options),
    loadPage: async (input) => {
      const page = await utils.client.socs.options.query(input)
      return { options: page.socs.map(toSocOption), hasMore: page.hasMore }
    },
  }
}
