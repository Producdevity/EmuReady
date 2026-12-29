'use client'

import { AdminPage, TwoColumns } from '@/components/admin'
import { ReleaseForm } from './components/ReleaseForm'
import { ReleaseList } from './components/ReleaseList'

export default function AdminReleasesClientPage() {
  return (
    <AdminPage title="Android releases">
      <TwoColumns>
        <ReleaseForm />
        <ReleaseList />
      </TwoColumns>
    </AdminPage>
  )
}
