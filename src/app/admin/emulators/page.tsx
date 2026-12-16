import { auth } from '@clerk/nextjs/server'
import AdminEmulatorsClientPage from './AdminEmulatorsClientPage'

export default async function AdminEmulatorsPage() {
  await auth.protect()
  return <AdminEmulatorsClientPage />
}
