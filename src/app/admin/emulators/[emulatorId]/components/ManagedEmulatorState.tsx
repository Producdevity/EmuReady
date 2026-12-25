import { type AdminListQuery, AdminErrorState, NoAccess } from '@/components/admin'
import { ListSkeleton } from '@/components/ui'
import { isTRPCNotFoundError } from '@/lib/trpc-client-errors'

interface Props {
  query: Pick<AdminListQuery, 'error' | 'refetch'>
  canManage: boolean | undefined
}

/** What a page of an emulator shows while there is no emulator to manage. */
export function ManagedEmulatorState(props: Props) {
  const { error } = props.query

  if (props.canManage === false) {
    return <NoAccess detail="Only its verified developers and the staff manage this emulator." />
  }
  if (!error) return <ListSkeleton rows={6} />

  const isNotFound = isTRPCNotFoundError(error)
  return (
    <AdminErrorState
      title={isNotFound ? 'Emulator not found' : undefined}
      error={error}
      message={isNotFound ? 'The emulator was deleted or never existed.' : undefined}
      onRetry={() => void props.query.refetch()}
    />
  )
}
