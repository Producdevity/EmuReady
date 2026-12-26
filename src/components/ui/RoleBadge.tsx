import { Badge } from '@/components/ui/Badge'
import { formatUserRole } from '@/utils/format'
import { Role } from '@orm'

interface Props {
  role: Role
}

export function RoleBadge(props: Props) {
  if (props.role === Role.USER) return null

  return <Badge>{formatUserRole(props.role)}</Badge>
}
