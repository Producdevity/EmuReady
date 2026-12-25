import { auth } from '@clerk/nextjs/server'
import { type Metadata } from 'next'
import { AdminOverview } from './dashboard/AdminOverview'

export const metadata: Metadata = {
  title: 'Admin',
}

export default async function AdminOverviewPage() {
  await auth.protect()
  return <AdminOverview />
}
