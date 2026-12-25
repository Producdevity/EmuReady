import { auth } from '@clerk/nextjs/server'
import { ProcessorsAdminPage } from '@/app/admin/components/processors'

export default async function AdminGpusPage() {
  await auth.protect()
  return <ProcessorsAdminPage kind="gpu" />
}
