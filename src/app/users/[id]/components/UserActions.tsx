import { SignInButton } from '@clerk/nextjs'
import { Ban, Link2, UserCog } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type UserProfile, type Viewer } from '@/app/users/[id]/user-profile'
import { FollowUserButton } from '@/components/social/FollowUserButton'
import { FriendMenuItem } from '@/components/social/FriendMenuItem'
import { ActionMenu, ActionMenuGroup, ActionMenuItem, Button } from '@/components/ui'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { FlagUserButton } from '@/features/users/flag/client/FlagUserButton'
import { api } from '@/lib/api'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

interface Props {
  user: Pick<UserProfile, 'id' | 'name' | 'allowFollows' | 'allowFriendRequests'>
  viewer: Viewer
}

export function UserActions(props: Props) {
  const { user, viewer } = props
  const router = useRouter()
  const blocks = useUserBlockActions()
  const isOwnPage = viewer?.id === user.id
  const canContact = Boolean(viewer) && !isOwnPage
  const followQuery = api.social.isFollowing.useQuery({ userId: user.id }, { enabled: canContact })
  const isFollowing = followQuery.data?.isFollowing ?? false

  return (
    <div className="flex flex-wrap gap-3">
      {isOwnPage && (
        <Button asChild variant="secondary" className="max-sm:flex-1">
          <Link href="/profile">Edit profile</Link>
        </Button>
      )}
      {canContact && followQuery.data && (user.allowFollows || isFollowing) && (
        <FollowUserButton
          userId={user.id}
          userName={user.name}
          isFollowing={isFollowing}
          className="max-sm:flex-1"
        />
      )}
      {viewer === null && user.allowFollows && (
        <SignInButton mode="modal">
          <Button variant="secondary" className="max-sm:flex-1">
            Sign in to follow
          </Button>
        </SignInButton>
      )}
      {canContact && <FlagUserButton userId={user.id} userName={user.name} />}
      <ActionMenu label="More actions">
        {canContact && <FriendMenuItem userId={user.id} canRequest={user.allowFriendRequests} />}
        <ActionMenuItem
          icon={Link2}
          label="Copy link"
          onSelect={() => copyToClipboard(`${window.location.origin}/users/${user.id}`, 'link')}
        />
        {canContact && (
          <ActionMenuItem
            icon={Ban}
            label="Block user"
            isDanger
            disabled={blocks.isPending}
            onSelect={() => void blocks.block({ id: user.id, name: user.name })}
          />
        )}
        {canContact && roleIncludesRole(viewer?.role, Role.MODERATOR) && (
          <ActionMenuGroup label="Moderation">
            <ActionMenuItem
              icon={UserCog}
              label="Manage user"
              onSelect={() => router.push(`/admin/users?userId=${user.id}`)}
            />
          </ActionMenuGroup>
        )}
      </ActionMenu>
    </div>
  )
}
