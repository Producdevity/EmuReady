'use client'

import { Ban } from 'lucide-react'
import { Button } from '@/components/ui'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { api } from '@/lib/api'
import { SocialConnectionList } from './SocialConnectionList'

interface Props {
  page: number
  limit: number
  search: string
  onPageChange: (page: number) => void
}

function BlockedList(props: Props) {
  const blockActions = useUserBlockActions()

  const query = api.social.getBlockedUsers.useQuery({
    page: props.page,
    limit: props.limit,
    search: props.search || undefined,
  })

  return (
    <SocialConnectionList
      items={query.data?.items.map((item) => ({ id: item.id, user: item.receiver }))}
      isPending={query.isPending}
      pagination={query.data?.pagination}
      onPageChange={props.onPageChange}
      emptyMessage="No blocked users"
      actionSkeletonClassName="w-24"
      skeletonRows={props.limit}
      renderAction={(user) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            blockActions.unblock({ id: user.id, name: user.name }).catch(console.error)
          }}
          disabled={blockActions.isPending}
          icon={Ban}
        >
          Unblock
        </Button>
      )}
    />
  )
}

export default BlockedList
