import { AdminErrorState } from '@/components/admin'
import { ListSkeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { ConfigJsonEditor } from './ConfigJsonEditor'

interface Props {
  emulator: { id: string; name: string }
  onDraftChange: (hasDraft: boolean) => void
  onSaved: () => void
}

/** Loads the settings as JSON. A draft never starts from an answer of an earlier visit. */
export function ConfigJson(props: Props) {
  const config = api.customFieldConfigs.get.useQuery(
    { emulatorId: props.emulator.id },
    {
      staleTime: 0,
      refetchOnMount: 'always',
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  )

  if (config.isError) {
    return <AdminErrorState message={config.error.message} onRetry={() => void config.refetch()} />
  }
  if (!config.data || !config.isFetchedAfterMount) return <ListSkeleton rows={8} />

  return <ConfigJsonEditor {...props} snapshot={config.data} />
}
