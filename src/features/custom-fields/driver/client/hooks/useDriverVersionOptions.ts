import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { SYSTEM_DRIVER_VALUE } from '@/features/custom-fields/driver/shared/driver-version'
import { api } from '@/lib/api'

const FIXED_OPTIONS: SelectOption[] = [
  { id: 'N/A', name: 'Select for Non-Android Device' },
  { id: SYSTEM_DRIVER_VALUE, name: SYSTEM_DRIVER_VALUE },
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
            ? 'Some drivers failed to load from GitHub. If yours is missing, type its name.'
            : undefined,
      }
    },
  }
}
