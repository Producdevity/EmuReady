import { type Metadata } from 'next'
import { Suspense } from 'react'
import { generatePageMetadata, USER_PROFILE_TITLE } from '@/lib/seo/metadata'
import { getUserForSEO } from '@/server/db/seo-queries'
import { ExistingUser } from './components/ExistingUser'
import { UserPageSkeleton } from './components/UserPageSkeleton'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const user = await getUserForSEO(params.id)

  if (!user) return generatePageMetadata('User not found')

  const displayName = user.name || 'Anonymous User'
  const description = `View ${displayName}'s compatibility reports and contributions on EmuReady.`

  return generatePageMetadata(
    `${displayName} - ${USER_PROFILE_TITLE}`,
    description,
    `/users/${user.id}`,
    user.profileImage || undefined,
  )
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<UserPageSkeleton />}>
      <ExistingUser params={props.params} />
    </Suspense>
  )
}
