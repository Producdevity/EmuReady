import { useState } from 'react'
import { AdminErrorState } from '@/components/admin'
import { EmptyState, List, ListSkeleton, Section } from '@/components/ui'
import { api } from '@/lib/api'
import { runWithToast } from '@/utils/runWithToast'
import { DeleteReleaseDialog } from './DeleteReleaseDialog'
import { type AdminRelease, ReleaseRow } from './ReleaseRow'

export function ReleaseList() {
  const query = api.adminReleases.list.useQuery({})
  const publishLatest = api.adminReleases.publishLatest.useMutation()
  const [releaseToDelete, setReleaseToDelete] = useState<AdminRelease | null>(null)

  return (
    <Section title="Releases">
      {query.error && !query.data ? (
        <AdminErrorState
          title="The releases could not be loaded"
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data ? (
        <ListSkeleton rows={4} />
      ) : query.data.length === 0 ? (
        <EmptyState title="No releases yet" />
      ) : (
        <List>
          {query.data.map((release, index) => (
            <ReleaseRow
              key={release.id}
              release={release}
              isOpenAtFirst={index === 0}
              isPublishing={publishLatest.isPending}
              onPublish={() =>
                void runWithToast(async () => {
                  await publishLatest.mutateAsync({ id: release.id })
                  return `${release.versionName} is now the ${release.channel} update`
                }, 'Failed to publish the release')
              }
              onDelete={() => setReleaseToDelete(release)}
            />
          ))}
        </List>
      )}
      {releaseToDelete && (
        <DeleteReleaseDialog release={releaseToDelete} onClose={() => setReleaseToDelete(null)} />
      )}
    </Section>
  )
}
