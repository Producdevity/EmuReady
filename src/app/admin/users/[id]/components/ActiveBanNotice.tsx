import Link from 'next/link'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getUserName } from '@/app/admin/utils/user-name'
import { AdminNotice } from '@/components/admin'
import { Button, LocalizedDate } from '@/components/ui'
import { api } from '@/lib/api'

interface Props {
  userId: string
}

export function ActiveBanNotice(props: Props) {
  const query = api.userBans.checkUserBanStatus.useQuery({ userId: props.userId })
  const ban = query.data?.ban

  return (
    <AdminNotice
      tone="warning"
      title="This user is banned"
      className="mb-6"
      action={
        ban && (
          <Button asChild variant="secondary" size="sm">
            <Link href={`${ADMIN_ROUTES.USER_BANS}?search=${encodeURIComponent(ban.user.email)}`}>
              View ban
            </Link>
          </Button>
        )
      }
    >
      {ban ? (
        <>
          <p>{`Reason: ${ban.reason}`}</p>
          <p>
            {ban.bannedBy ? `By ${getUserName(ban.bannedBy)} on ` : 'Since '}
            <LocalizedDate date={ban.bannedAt} format="date" />
            <span>{ban.expiresAt ? ', until ' : ', permanent'}</span>
            {ban.expiresAt && <LocalizedDate date={ban.expiresAt} format="date" />}
          </p>
        </>
      ) : (
        query.error && <p>The details of the ban could not be loaded.</p>
      )}
    </AdminNotice>
  )
}
