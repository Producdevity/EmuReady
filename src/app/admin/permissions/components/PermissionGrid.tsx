import {
  isAllowed,
  isChanged,
  isLocked,
  type MatrixPermission,
  type PermissionChanges,
} from '@/app/admin/permissions/permission-changes'
import { Checkbox } from '@/components/ui'
import { cn } from '@/lib/utils'
import { formatUserRole } from '@/utils/format'
import { ROLE_HIERARCHY } from '@/utils/permission-system'
import { type Role } from '@orm'

interface Props {
  label: string
  permissions: MatrixPermission[]
  changes: PermissionChanges
  canChange: boolean
  onToggle: (permission: MatrixPermission, role: Role) => void
}

export function PermissionGrid(props: Props) {
  return (
    <table aria-label={props.label} className="w-full table-fixed">
      <thead>
        <tr className="text-sm text-soft">
          <th scope="col" className="px-5 pb-2.5 text-left font-normal">
            Permission
          </th>
          {ROLE_HIERARCHY.map((role) => (
            <th key={role} scope="col" className="w-23 px-1 pb-2.5 text-center font-normal">
              {formatUserRole(role)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="bg-surface">
        {props.permissions.map((permission) => (
          <tr
            key={permission.id}
            className="border-t border-line first:border-t-0 first:[&>*:first-child]:rounded-tl-list first:[&>*:last-child]:rounded-tr-list last:[&>*:first-child]:rounded-bl-list last:[&>*:last-child]:rounded-br-list"
          >
            <th scope="row" className="bg-surface px-5 py-3 text-left font-normal">
              <span className="block font-semibold wrap-anywhere">{permission.label}</span>
              {permission.description && (
                <span className="block text-sm wrap-anywhere text-soft">
                  {permission.description}
                </span>
              )}
            </th>
            {ROLE_HIERARCHY.map((role) => {
              const locked = isLocked(permission, role)
              return (
                <td key={role} className="bg-surface p-1 text-center">
                  <span
                    title={locked ? 'Super Admin always has this permission' : undefined}
                    className={cn(
                      'inline-grid size-11 place-items-center rounded-lg',
                      isChanged(props.changes, permission, role) && 'bg-accent-soft',
                    )}
                  >
                    <Checkbox
                      aria-label={`${formatUserRole(role)}: ${permission.label}`}
                      checked={isAllowed(props.changes, permission, role)}
                      disabled={!props.canChange || locked}
                      onChange={() => props.onToggle(permission, role)}
                    />
                  </span>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
