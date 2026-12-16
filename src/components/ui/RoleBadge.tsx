'use client'

import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils'
import { getRoleColor } from '@/utils/badge-colors'
import { formatUserRole } from '@/utils/format'
import { Role } from '@orm'

interface RoleBadgeProps {
  role: Role
  size?: 'sm' | 'md'
  className?: string
}

export function RoleBadge(props: RoleBadgeProps) {
  const size = props.size ?? 'sm'

  // Don't show badge for regular users
  if (props.role === Role.USER) return null

  return (
    <Badge size={size} pill className={cn(getRoleColor(props.role), props.className)}>
      {formatUserRole(props.role)}
    </Badge>
  )
}
