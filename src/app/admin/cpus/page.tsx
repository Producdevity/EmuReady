import { auth } from '@clerk/nextjs/server'
import { type Metadata } from 'next'
import { ProcessorsAdminPage } from '@/app/admin/components/processors'

export const metadata: Metadata = {
  title: 'CPUs - Admin',
  description: 'Manage the CPUs of PC Compatibility Reports.',
}

export default async function AdminCpusPage() {
  await auth.protect()
  return <ProcessorsAdminPage kind="cpu" />
}
