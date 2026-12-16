import { auth } from '@clerk/nextjs/server'
import AdminPerformanceClientPage from './AdminPerformanceClientPage'

export default async function AdminPerformancePage() {
  await auth.protect()
  return <AdminPerformanceClientPage />
}
