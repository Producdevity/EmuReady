import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'

const FIXED_OPTIONS: SelectOption[] = [
  { id: 'N/A', name: 'Select for Non-Android Device' },
  { id: 'Default System Driver', name: 'Default System Driver' },
]

export function useDriverVersionOptions(): RemoteOptions<SelectOption> {
  const utils = api.useUtils()

  return {
    queryKey: getQueryKey(api.driverVersions.search),
    fixedOptions: FIXED_OPTIONS,
    loadPage: async (input) => {
      const page = await utils.client.driverVersions.search.query(input)
      return {
        options: page.releases.map((release) => ({ id: release.value, name: release.label })),
        hasMore: page.hasMore,
        notice:
          page.rateLimited || page.errorMessage
            ? 'Some drivers could not be loaded from GitHub. Type the name of your driver if it is missing.'
            : undefined,
      }
    },
  }
}
