import { auth } from '@clerk/nextjs/server'
import AdminGameEditClientPage from './AdminGameEditClientPage'

interface Props {
  params: Promise<{ id: string }>
}

export default async function AdminGameEditPage(props: Props) {
  await auth.protect()
  const { id } = await props.params
  return <AdminGameEditClientPage gameId={id} />
}
