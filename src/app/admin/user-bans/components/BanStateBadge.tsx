import { BAN_STATES, getBanState, type UserBan } from '@/app/admin/user-bans/ban'
import { Badge } from '@/components/ui'

interface Props {
  ban: Pick<UserBan, 'isActive' | 'expiresAt'>
}

export function BanStateBadge(props: Props) {
  const { label, variant } = BAN_STATES[getBanState(props.ban)]

  return <Badge variant={variant}>{label}</Badge>
}
