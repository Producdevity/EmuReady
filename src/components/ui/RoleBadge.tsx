import { Badge } from '@/components/ui/Badge'
import { getRoleVariant } from '@/utils/badge-colors'
import { formatUserRole } from '@/utils/format'
import { Role } from '@orm'

interface Props {
  role: Role
}

export function RoleBadge(props: Props) {
  if (props.role === Role.USER) return null

  return (
    <Badge size="sm" pill variant={getRoleVariant(props.role)}>
      {formatUserRole(props.role)}
    </Badge>
  )
}
