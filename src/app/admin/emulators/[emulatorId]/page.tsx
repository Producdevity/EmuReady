import { auth } from '@clerk/nextjs/server'
import EditEmulatorClientPage from './EditEmulatorClientPage'

interface Props {
  params: Promise<{ emulatorId: string }>
}

export default async function EditEmulatorPage(props: Props) {
  await auth.protect()
  const { emulatorId } = await props.params
  return <EditEmulatorClientPage emulatorId={emulatorId} />
}
