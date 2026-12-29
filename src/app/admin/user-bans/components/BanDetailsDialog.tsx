import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getBanState, type UserBan } from '@/app/admin/user-bans/ban'
import { getUserName } from '@/app/admin/utils/user-name'
import { CopyValue, PlainDetails } from '@/components/admin'
import { Button, DetailRow, LocalizedDate, Modal } from '@/components/ui'
import { formatUserRole } from '@/utils/format'
import { BannedUserFlags } from './BannedUserFlags'
import { BanStateBadge } from './BanStateBadge'

interface Props {
  ban: UserBan
  canLift: boolean
  onLift: () => void
  onClose: () => void
}

export function BanDetailsDialog(props: Props) {
  const { ban } = props
  const name = getUserName(ban.user)

  return (
    <Modal isOpen onClose={props.onClose} title={`Ban of ${name}`} size="lg">
      <PlainDetails>
        <DetailRow label="Status">
          <BanStateBadge ban={ban} />
        </DetailRow>
        <DetailRow label="User">
          <Link
            href={`${ADMIN_ROUTES.USERS}/${ban.userId}`}
            className="text-accent hover:underline"
          >
            {name}
          </Link>
          <span className="block text-sm text-soft">
            {`${ban.user.email}, ${formatUserRole(ban.user.role)}`}
          </span>
        </DetailRow>
        <DetailRow label="Reason">{ban.reason}</DetailRow>
        <DetailRow label="Banned">
          <LocalizedDate date={ban.bannedAt} format="dateTime" />
          {ban.bannedBy && <span>{`, by ${getUserName(ban.bannedBy)}`}</span>}
        </DetailRow>
        <DetailRow label="Until">
          {ban.expiresAt ? <LocalizedDate date={ban.expiresAt} format="dateTime" /> : 'Never ends'}
        </DetailRow>
        {ban.unbannedAt && (
          <DetailRow label="Lifted">
            <LocalizedDate date={ban.unbannedAt} format="dateTime" />
            {ban.unbannedBy && <span>{`, by ${getUserName(ban.unbannedBy)}`}</span>}
          </DetailRow>
        )}
        <DetailRow label="Votes">
          {ban.votesNullified ? 'Not counted during the ban' : 'Still counted'}
        </DetailRow>
        {ban.notes && (
          <DetailRow label="Staff note">
            <span className="whitespace-pre-line">{ban.notes}</span>
          </DetailRow>
        )}
        <DetailRow label="Ban ID">
          <CopyValue label="the ban ID" value={ban.id} />
        </DetailRow>
        <DetailRow label="User ID">
          <CopyValue label="the user ID" value={ban.userId} />
        </DetailRow>
      </PlainDetails>
      <BannedUserFlags userId={ban.userId} />
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={props.onClose}>
          Close
        </Button>
        {props.canLift && getBanState(ban) !== 'lifted' && (
          <Button onClick={props.onLift}>Lift ban</Button>
        )}
      </div>
    </Modal>
  )
}
