import { useState } from 'react'
import { type AdminUser } from '@/app/admin/users/user'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminNotice, FormDialog } from '@/components/admin'
import { RadioList } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { formatUserRole } from '@/utils/format'
import getErrorMessage from '@/utils/getErrorMessage'
import {
  hasPermission,
  PERMISSIONS,
  ROLE_HIERARCHY,
  roleIncludesRole,
} from '@/utils/permission-system'
import { Role } from '@orm'

const ROLE_HINTS: Record<Role, string> = {
  [Role.USER]: 'Adds reports and votes',
  [Role.AUTHOR]: 'Reports are approved without review',
  [Role.DEVELOPER]: 'Also manages the emulators set under Verified developers',
  [Role.MODERATOR]: 'Reviews reports, games and users',
  [Role.ADMIN]: 'Also changes the catalog and access',
  [Role.SUPER_ADMIN]: 'Can do everything. Only a Super Admin can give this role',
}

interface Props {
  user: AdminUser
  onClose: () => void
}

export function RoleDialog(props: Props) {
  const { user } = props
  const name = getUserName(user)
  const utils = api.useUtils()
  const viewer = api.users.me.useQuery().data
  const [role, setRole] = useState(user.role)
  const update = api.users.updateRole.useMutation({
    onSuccess: async () => {
      toast.success(`${name} has the role ${formatUserRole(role)}`)
      await utils.users.invalidate()
      props.onClose()
    },
  })
  const canGiveSuperAdmin = hasPermission(viewer?.permissions, PERMISSIONS.MODIFY_SUPER_ADMIN_USERS)
  const isOwnAdminRole = viewer?.id === user.id && roleIncludesRole(user.role, Role.ADMIN)

  function isBlocked(option: Role) {
    if (option === user.role) return false
    if (option === Role.SUPER_ADMIN) return !canGiveSuperAdmin
    return isOwnAdminRole && !roleIncludesRole(option, Role.ADMIN)
  }

  return (
    <FormDialog
      title={`Role of ${name}`}
      submitLabel="Save role"
      isSaving={update.isPending}
      isSubmitDisabled={role === user.role}
      error={update.error ? getErrorMessage(update.error, 'Failed to save the role.') : undefined}
      onClose={props.onClose}
      onSubmit={() => update.mutate({ userId: user.id, role })}
    >
      <RadioList
        label="Role"
        options={ROLE_HIERARCHY.map((value) => ({
          value,
          label: formatUserRole(value),
          hint: ROLE_HINTS[value],
          disabled: isBlocked(value),
        }))}
        value={role}
        onChange={setRole}
      />
      {isOwnAdminRole && (
        <p className="text-sm text-soft">You cannot take the Admin role from yourself.</p>
      )}
      {role === Role.DEVELOPER && user.role !== Role.DEVELOPER && (
        <AdminNotice title="Choose the emulators next">
          <p>
            Add {name} under Verified developers. Without an emulator, a developer has nothing to
            manage.
          </p>
        </AdminNotice>
      )}
    </FormDialog>
  )
}
