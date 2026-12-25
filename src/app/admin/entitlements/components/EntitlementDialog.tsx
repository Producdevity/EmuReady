import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { type Entitlement, SOURCE_NAMES, STATUSES } from '@/app/admin/entitlements/entitlement'
import { useEntitlementActions } from '@/app/admin/entitlements/useEntitlementActions'
import { getUserName } from '@/app/admin/utils/user-name'
import { CopyValue } from '@/components/admin'
import { Badge, Button, DetailList, DetailRow, LocalizedDate, Modal } from '@/components/ui'
import { EntitlementStatus } from '@orm'

interface Props {
  entitlement: Entitlement
  onClose: () => void
}

export function EntitlementDialog(props: Props) {
  const { entitlement } = props
  const { user } = entitlement
  const { revoke, restore } = useEntitlementActions()
  const status = STATUSES[entitlement.status]
  const isActive = entitlement.status === EntitlementStatus.ACTIVE

  async function change() {
    const changed = isActive
      ? await revoke(entitlement.id, getUserName(user))
      : await restore(entitlement.id)
    if (changed) props.onClose()
  }

  return (
    <Modal isOpen onClose={props.onClose} title={`Entitlement of ${getUserName(user)}`} size="lg">
      <DetailList>
        <DetailRow label="User">
          <Link href={`${ADMIN_ROUTES.USERS}/${user.id}`} className="text-accent hover:underline">
            {[user.name, user.email].filter(Boolean).join(', ') || 'No name'}
          </Link>
        </DetailRow>
        <DetailRow label="Source">{SOURCE_NAMES[entitlement.source]}</DetailRow>
        <DetailRow label="Status">
          <Badge variant={status.variant}>{status.label}</Badge>
        </DetailRow>
        {entitlement.referenceId && (
          <DetailRow label="Reference">
            <CopyValue label="reference" value={entitlement.referenceId} />
          </DetailRow>
        )}
        <DetailRow label="Added">
          <LocalizedDate date={entitlement.grantedAt} format="dateTime" />
        </DetailRow>
        {entitlement.revokedAt && (
          <DetailRow label="Revoked">
            <LocalizedDate date={entitlement.revokedAt} format="dateTime" />
          </DetailRow>
        )}
        {entitlement.notes && (
          <DetailRow label="Staff note">
            <span className="whitespace-pre-wrap">{entitlement.notes}</span>
          </DetailRow>
        )}
      </DetailList>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={props.onClose}>
          Close
        </Button>
        <Button variant={isActive ? 'danger' : 'primary'} onClick={() => void change()}>
          {isActive ? 'Revoke' : 'Restore'}
        </Button>
      </div>
    </Modal>
  )
}
