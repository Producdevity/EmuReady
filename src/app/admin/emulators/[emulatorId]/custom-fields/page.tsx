import { auth } from '@clerk/nextjs/server'
import EmulatorCustomFieldsClientPage from './EmulatorCustomFieldsClientPage'

interface Props {
  params: Promise<{ emulatorId: string }>
}

export default async function EmulatorCustomFieldsPage(props: Props) {
  await auth.protect()
  const { emulatorId } = await props.params
  return <EmulatorCustomFieldsClientPage emulatorId={emulatorId} />
}
