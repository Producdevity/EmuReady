import { auth } from '@clerk/nextjs/server'
import AdminDevicesClientPage from './AdminDevicesClientPage'

export default async function AdminDevicesPage() {
  await auth.protect()
  return <AdminDevicesClientPage />
}
