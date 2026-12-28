'use client'

import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils'
import { getRoleColor } from '@/utils/badge-colors'
import { formatUserRole } from '@/utils/format'
import { Role } from '@orm'

interface Props {
  role: Role
  size?: 'sm' | 'md'
  className?: string
}

export function RoleBadge(props: Props) {
  const size = props.size ?? 'sm'

  if (props.role === Role.USER) return null

  return (
    <Badge size={size} pill className={cn(getRoleColor(props.role), props.className)}>
      {formatUserRole(props.role)}
    </Badge>
  )
}
