import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import UserProfilePage from '@/app/users/[id]/UserProfilePage'
import { getUserForSEO } from '@/server/db/seo-queries'
import UserProfilePageSkeleton from './UserProfilePageSkeleton'

interface Props {
  params: Promise<{ id: string }>
}

export async function UserPageContent(props: Props) {
  const params = await props.params
  const user = await getUserForSEO(params.id)

  if (!user) notFound()

  return (
    <Suspense fallback={<UserProfilePageSkeleton />}>
      <UserProfilePage />
    </Suspense>
  )
}
