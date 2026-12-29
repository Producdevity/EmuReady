import { type RouterOutput } from '@/types/trpc'

type VerifiedDeveloperRecord =
  RouterOutput['verifiedDevelopers']['getVerifiedDevelopers']['verifiedDevelopers'][number]

export type VerifiedDeveloper = Pick<VerifiedDeveloperRecord, 'id' | 'emulator' | 'notes'> & {
  user: Pick<VerifiedDeveloperRecord['user'], 'id' | 'name' | 'email' | 'profileImage'>
}
