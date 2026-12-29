import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import AdminUsersClientPage from './AdminUsersClientPage'
import { USER_RECORD_TABS_BY_OLD_NAME } from './user-record-tabs'

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const OldRecordAddressSchema = z.object({ userId: z.uuid(), tab: z.string().catch('') })

export default async function AdminUsersPage(props: Props) {
  await auth.protect()
  const oldAddress = OldRecordAddressSchema.safeParse(await props.searchParams).data
  if (oldAddress) {
    const tab = USER_RECORD_TABS_BY_OLD_NAME.get(oldAddress.tab)
    redirect(`${ADMIN_ROUTES.USERS}/${oldAddress.userId}${tab ? `?tab=${tab}` : ''}`)
  }
  return <AdminUsersClientPage />
}
