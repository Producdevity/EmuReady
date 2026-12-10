import { cn } from '@/lib/utils'
import { Role } from '@orm'

interface Props {
  role: Role
  currentRole: Role
  onClick: () => void
}

const roleColorMap: Record<Role, string> = {
  [Role.ADMIN]: 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300',
  [Role.AUTHOR]: 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300',
  [Role.USER]: 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200',
  [Role.SUPER_ADMIN]: 'bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300',
  [Role.MODERATOR]: 'bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300',
  [Role.DEVELOPER]: 'bg-cyan-100 dark:bg-cyan-900 text-cyan-700 dark:text-cyan-300',
}

function UserRoleButton(props: Props) {
  const isActive = props.role === props.currentRole

  return (
    <button
      type="button"
      aria-pressed={isActive}
      className={cn(
        'rounded-md px-1 py-2 text-sm font-medium break-words focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none pointer-coarse:min-h-11',
        isActive
          ? cn(
              roleColorMap[props.role],
              'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-gray-800',
            )
          : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
      )}
      onClick={props.onClick}
    >
      {props.role}
    </button>
  )
}

export default UserRoleButton
