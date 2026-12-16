import { auth } from '@clerk/nextjs/server'
import GameApprovalsClientPage from './GameApprovalsClientPage'

export default async function GameApprovalsPage() {
  await auth.protect()
  return <GameApprovalsClientPage />
}
