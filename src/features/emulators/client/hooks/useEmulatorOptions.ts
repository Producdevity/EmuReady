import { getQueryKey } from '@trpc/react-query'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'

type EmulatorSummary = RouterOutput['emulators']['get']['emulators'][number]

/** The emulator fields that a picker or a selected-emulator card needs. */
export interface EmulatorChoice extends Pick<EmulatorSummary, 'id' | 'name' | 'logo'> {
  systems: Pick<EmulatorSummary['systems'][number], 'id' | 'name'>[]
}

export interface EmulatorOption extends SelectOption {
  emulator: EmulatorChoice
}

/** Every emulator, or only the ones that support a system. */
export function useEmulatorOptions(systemId?: string): RemoteOptions<EmulatorOption> {
  const utils = api.useUtils()

  return {
    queryKey: [...getQueryKey(api.emulators.get), { systemId }],
    loadPage: async (input) => {
      const page = await utils.client.emulators.get.query({ ...input, systemId })
      return {
        options: page.emulators.map((emulator) => ({
          id: emulator.id,
          name: emulator.name,
          emulator,
        })),
        hasMore: page.pagination.hasNextPage,
      }
    },
  }
}
