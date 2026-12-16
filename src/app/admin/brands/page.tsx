import { auth } from '@clerk/nextjs/server'
import AdminBrandsClientPage from './AdminBrandsClientPage'

export default async function AdminBrandsPage() {
  await auth.protect()
  return <AdminBrandsClientPage />
}
