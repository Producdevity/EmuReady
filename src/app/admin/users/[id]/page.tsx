import { auth } from '@clerk/nextjs/server'
import { notFound } from 'next/navigation'
import * as z from 'zod'
import UserRecordClientPage from './UserRecordClientPage'

interface Props {
  params: Promise<{ id: string }>
}

export default async function AdminUserPage(props: Props) {
  await auth.protect()
  const userId = z.uuid().safeParse((await props.params).id)
  if (!userId.success) notFound()
  return <UserRecordClientPage userId={userId.data} />
}
