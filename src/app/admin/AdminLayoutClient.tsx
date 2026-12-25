'use client'

import { RedirectToSignIn, useUser } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { useEffect, type PropsWithChildren } from 'react'
import { AdminErrorState } from '@/components/admin'
import { api } from '@/lib/api'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { AdminFrame } from './components/frame/AdminFrame'
import AdminLoading from './loading'

export default function AdminLayoutClient(props: PropsWithChildren) {
  const router = useRouter()
  const { user, isLoaded } = useUser()
  const viewerQuery = api.users.me.useQuery(undefined, { enabled: !!user })
  const viewer = viewerQuery.data
  const hasAccess = hasPermission(viewer?.permissions, PERMISSIONS.ACCESS_ADMIN_PANEL)
  const isRefused = Boolean(viewer) && !hasAccess

  useEffect(() => {
    if (isRefused) router.replace('/')
  }, [isRefused, router])

  if (isLoaded && !user) return <RedirectToSignIn />
  if (viewerQuery.error && !viewer) {
    return (
      <div className="page-width py-16">
        <AdminErrorState
          title="Your account could not be loaded"
          message={getErrorMessage(viewerQuery.error)}
          onRetry={() => void viewerQuery.refetch()}
        />
      </div>
    )
  }
  if (!viewer) {
    return (
      <div className="page-width pt-4.5 pb-16 desk:pt-7">
        <AdminLoading />
      </div>
    )
  }
  if (!hasAccess) return null

  return <AdminFrame viewer={viewer}>{props.children}</AdminFrame>
}
