import { auth } from '@clerk/nextjs/server'
import AdminTitleIdToolsClientPage from './AdminTitleIdToolsClientPage'

export default async function AdminTitleIdToolsPage() {
  await auth.protect()
  return <AdminTitleIdToolsClientPage />
}
