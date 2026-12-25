import { useState } from 'react'
import {
  type groupPermissions,
  isAllowed,
  isLocked,
  type MatrixPermission,
  type PermissionChanges,
} from '@/app/admin/permissions/permission-changes'
import { SwitchRow } from '@/components/admin'
import { Card, FilterSelect, Section } from '@/components/ui'
import { formatUserRole } from '@/utils/format'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { Role } from '@orm'

const ROLE_OPTIONS = ROLE_HIERARCHY.map((value) => ({ value, label: formatUserRole(value) }))

interface Props {
  groups: ReturnType<typeof groupPermissions>
  changes: PermissionChanges
  canChange: boolean
  onToggle: (permission: MatrixPermission, role: Role) => void
}

/** One role at a time, because all roles next to each other need a wide screen. */
export function PermissionSwitches(props: Props) {
  const [role, setRole] = useState<Role>(Role.MODERATOR)

  return (
    <div className="space-y-7">
      <FilterSelect
        label="Role"
        options={ROLE_OPTIONS}
        value={role}
        onChange={setRole}
        className="w-full"
      />
      {props.groups.map((group) => (
        <Section key={group.name} title={group.name}>
          <Card className="divide-y divide-line py-1">
            {group.permissions.map((permission) => (
              <SwitchRow
                key={permission.id}
                label={permission.label}
                hint={permission.description ?? undefined}
                checked={isAllowed(props.changes, permission, role)}
                onChange={() => props.onToggle(permission, role)}
                disabled={!props.canChange || isLocked(permission, role)}
              />
            ))}
          </Card>
        </Section>
      ))}
    </div>
  )
}
