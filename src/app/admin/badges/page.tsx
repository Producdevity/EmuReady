import { auth } from '@clerk/nextjs/server'
import AdminBadgesClientPage from './AdminBadgesClientPage'

export default async function AdminBadgesPage() {
  await auth.protect()
  return <AdminBadgesClientPage />
}
