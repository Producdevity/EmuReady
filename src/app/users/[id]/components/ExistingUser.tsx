import { notFound } from 'next/navigation'
import { getUserForSEO } from '@/server/db/seo-queries'
import { UserPage } from './UserPage'

interface Props {
  params: Promise<{ id: string }>
}

export async function ExistingUser(props: Props) {
  const params = await props.params
  const user = await getUserForSEO(params.id)
  if (!user) notFound()

  return <UserPage key={user.id} userId={user.id} />
}
