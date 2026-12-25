import { type UserProfile } from '@/app/users/[id]/user-profile'
import {
  Avatar,
  Badge,
  BannedUserBadge,
  LocalizedDate,
  RoleBadge,
  UserBadgeItem,
} from '@/components/ui'
import { getTrustLevel } from '@/lib/trust/config'

interface Props {
  user: UserProfile
}

export function UserHeading(props: Props) {
  const { user } = props

  return (
    <header>
      <div className="flex items-center gap-4.5">
        <Avatar name={user.name} src={user.profileImage} size="lg" />
        <div className="min-w-0">
          <h1 className="text-title wrap-anywhere">{user.name ?? 'Anonymous'}</h1>
          <p className="text-soft">
            Joined <LocalizedDate date={user.createdAt} format="monthYear" />
          </p>
        </div>
      </div>

      {!user.limitedProfile && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <RoleBadge role={user.role} />
          <Badge size="sm" pill>
            {`${getTrustLevel(user.trustScore).name}, trust ${user.trustScore.toLocaleString('en')}`}
          </Badge>
          {user.userBadges.map((item) => (
            <UserBadgeItem
              key={item.id}
              name={item.badge.name}
              color={item.color}
              icon={item.badge.icon}
              description={item.badge.description}
            />
          ))}
          <BannedUserBadge isBanned={user.isBanned} label="Banned" />
        </div>
      )}

      {user.bio && <p className="mt-3 wrap-anywhere whitespace-pre-line">{user.bio}</p>}
    </header>
  )
}
