import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { toEmulatorOption } from '@/utils/options'

type EmulatorSummary = RouterOutput['emulators']['get']['emulators'][number]

export interface EmulatorChoice extends Pick<EmulatorSummary, 'id' | 'name' | 'logo'> {
  systems: Pick<EmulatorSummary['systems'][number], 'id' | 'name'>[]
}

export interface EmulatorOption extends SelectOption {
  emulator: EmulatorChoice
}

/** An emulator that was chosen before the picker loaded its options, such as from the address. */
export function useChosenEmulator(id: string | null | undefined): SelectOption | null {
  const query = api.emulators.byId.useQuery({ id: id ?? '' }, { enabled: Boolean(id) })
  return query.data ? toEmulatorOption(query.data) : null
}

export function useEmulatorOptions(systemId?: string): RemoteOptions<EmulatorOption> {
  const utils = api.useUtils()

  return {
    queryKey: [...getQueryKey(api.emulators.get), { systemId }],
    loadPage: async (input) => {
      const page = await utils.client.emulators.get.query({ ...input, systemId })
      return {
        options: page.emulators.map((emulator) => ({
          ...toEmulatorOption(emulator),
          emulator,
        })),
        hasMore: page.pagination.hasNextPage,
      }
    },
  }
}
