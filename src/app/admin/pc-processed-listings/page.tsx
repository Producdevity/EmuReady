import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'

export default async function PcProcessedListingsPage() {
  await auth.protect()
  redirect(`${ADMIN_ROUTES.PROCESSED_LISTINGS}?type=pc`)
}
