import { auth } from '@clerk/nextjs/server'
import { type Metadata } from 'next'
import { ProcessorsAdminPage } from '@/app/admin/components/processors'

export const metadata: Metadata = {
  title: 'GPUs - Admin',
  description: 'Manage the GPUs of PC Compatibility Reports.',
}

export default async function AdminGpusPage() {
  await auth.protect()
  return <ProcessorsAdminPage kind="gpu" />
}
