import { auth } from '@clerk/nextjs/server'
import AdminGamesClientPage from './AdminGamesClientPage'

export default async function AdminGamesPage() {
  await auth.protect()
  return <AdminGamesClientPage />
}
