import { BAN_STATES, getBanState, type UserBan } from '@/app/admin/user-bans/ban'
import { Badge } from '@/components/ui'

interface Props {
  ban: Pick<UserBan, 'isActive' | 'expiresAt'>
}

export function BanStateBadge(props: Props) {
  const { label, state } = BAN_STATES[getBanState(props.ban)]

  return <Badge state={state}>{label}</Badge>
}
