import { auth } from '@clerk/nextjs/server'
import EditPcListingClientPage from './EditPcListingClientPage'

interface Props {
  params: Promise<{ id: string }>
}

export default async function Page(props: Props) {
  await auth.protect()
  const { id } = await props.params

  return <EditPcListingClientPage pcListingId={id} />
}
