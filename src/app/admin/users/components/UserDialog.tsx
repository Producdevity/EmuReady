import { BanUserDialog } from '@/app/admin/user-bans/components/BanUserDialog'
import { type AdminUser } from '@/app/admin/users/user'
import { BadgesDialog } from './BadgesDialog'
import { DeleteUserDialog } from './DeleteUserDialog'
import { RoleDialog } from './RoleDialog'

export type UserDialogKind = 'role' | 'badges' | 'ban' | 'delete'

interface Props {
  kind: UserDialogKind
  user: AdminUser
  onClose: () => void
  onDeleted?: () => void
}

/** What staff can do with a user, from the list and from the record. */
export function UserDialog(props: Props) {
  const { user, onClose } = props

  switch (props.kind) {
    case 'role':
      return <RoleDialog user={user} onClose={onClose} />
    case 'badges':
      return <BadgesDialog user={user} onClose={onClose} />
    case 'ban':
      return <BanUserDialog userId={user.id} onClose={onClose} />
    case 'delete':
      return <DeleteUserDialog user={user} onClose={onClose} onDeleted={props.onDeleted} />
  }
}
