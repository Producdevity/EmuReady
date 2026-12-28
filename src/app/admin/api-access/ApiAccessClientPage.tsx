'use client'

import { redirect } from 'next/navigation'
import { AccessRestricted } from '@/app/admin/api-access/components/AccessRestricted'
import { AdminPageLayout } from '@/components/admin'
import { LoadingSpinner } from '@/components/ui'
import { api } from '@/lib/api'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'
import { AdminApiAccessPanel } from './components'

export default function ApiAccessClientPage() {
  const userQuery = api.users.me.useQuery()

  if (userQuery.isLoading) {
    return (
      <AdminPageLayout title="API Access" description="Loading API access controls...">
        <div className="flex justify-center py-16">
          <LoadingSpinner />
        </div>
      </AdminPageLayout>
    )
  }

  const user = userQuery.data
  if (!user || !roleIncludesRole(user.role, Role.DEVELOPER)) {
    return <AccessRestricted />
  }

  if (!roleIncludesRole(user.role, Role.ADMIN)) {
    return redirect('/admin/api-access/developer')
  }

  return <AdminApiAccessPanel userRole={user.role} />
}
