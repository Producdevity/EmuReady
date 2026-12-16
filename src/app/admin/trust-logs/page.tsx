import { auth } from '@clerk/nextjs/server'
import AdminTrustLogsClientPage from './AdminTrustLogsClientPage'

export default async function AdminTrustLogsPage() {
  await auth.protect()
  return <AdminTrustLogsClientPage />
}
