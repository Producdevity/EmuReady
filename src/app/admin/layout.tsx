import { auth } from '@clerk/nextjs/server'
import { Suspense, type PropsWithChildren } from 'react'
import AdminLayoutClient from './AdminLayoutClient'

export default function AdminLayout(props: PropsWithChildren) {
  return (
    <Suspense fallback={null}>
      <SignedInAdminLayout>{props.children}</SignedInAdminLayout>
    </Suspense>
  )
}

async function SignedInAdminLayout(props: PropsWithChildren) {
  await auth.protect()
  return <AdminLayoutClient>{props.children}</AdminLayoutClient>
}
