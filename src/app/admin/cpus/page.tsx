import { auth } from '@clerk/nextjs/server'
import { ProcessorsAdminPage } from '@/app/admin/components/processors'

export default async function AdminCpusPage() {
  await auth.protect()
  return <ProcessorsAdminPage kind="cpu" />
}
