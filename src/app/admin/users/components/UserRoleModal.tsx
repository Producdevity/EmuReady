'use client'

import { useId, useState, type SubmitEvent } from 'react'
import { Button, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterInput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'
import UserRoleButton from './UserRoleButton'

interface User {
  id: string
  name?: string | null
  email: string
  role: Role
}

interface Props {
  user: User
  onClose: () => void
}

const assignableRoles: Role[] = [Role.USER, Role.AUTHOR, Role.MODERATOR, Role.DEVELOPER, Role.ADMIN]

function UserRoleModal(props: Props) {
  // Get current user to check if they're SUPER_ADMIN
  const userQuery = api.users.me.useQuery()
  const utils = api.useUtils()

  const labelId = useId()
  const isSuperAdmin = hasRolePermission(userQuery.data?.role, Role.SUPER_ADMIN)
  const roles = isSuperAdmin ? [...assignableRoles, Role.SUPER_ADMIN] : assignableRoles

  const [role, setRole] = useState<Role>(
    props.user.role === Role.SUPER_ADMIN && !isSuperAdmin ? Role.ADMIN : props.user.role,
  )

  const updateRoleMutation = api.users.updateRole.useMutation({
    onSuccess: () => {
      toast.success(`Role updated to ${role}`)
      // Refetch both the users list and current user data
      utils.users.get.invalidate().catch(console.error)
      utils.users.me.invalidate().catch(console.error)
      props.onClose()
    },
    onError: (error) => {
      console.error('Error updating role:', error)
      toast.error(`Failed to update role: ${getErrorMessage(error)}`)
    },
  })

  const handleSubmit = (ev: SubmitEvent) => {
    ev.preventDefault()
    updateRoleMutation.mutate({
      userId: props.user.id,
      role,
    } satisfies RouterInput['users']['updateRole'])
  }

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title="Edit User Role"
      description={props.user.name ?? props.user.email}
      isBusy={updateRoleMutation.isPending}
    >
      <form onSubmit={handleSubmit}>
        <fieldset disabled={updateRoleMutation.isPending} className="min-w-0 space-y-4">
          <div className="space-y-2">
            <p id={labelId} className="text-sm font-medium text-gray-700 dark:text-gray-300">
              User Role
            </p>
            <fieldset aria-labelledby={labelId} className="grid min-w-0 grid-cols-3 gap-2">
              {roles.map((option) => (
                <UserRoleButton
                  key={option}
                  role={option}
                  currentRole={role}
                  onClick={() => setRole(option)}
                />
              ))}
            </fieldset>

            {role === Role.DEVELOPER && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                Note: Remember to verify this user for specific emulators after assigning the
                Developer role.
              </p>
            )}

            {!isSuperAdmin && props.user.role === Role.SUPER_ADMIN && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                Note: Only Super Admins can modify Super Admin roles
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={updateRoleMutation.isPending}
              disabled={
                role === props.user.role || (!isSuperAdmin && props.user.role === Role.SUPER_ADMIN)
              }
            >
              Save Changes
            </Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}

export default UserRoleModal
