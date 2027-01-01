import { expect, it } from 'vitest'
import { UpdatePrivacySchema } from '@/features/social/shared/privacy.schemas'

it.each([
  { showVotingActivity: 'false' },
  { userId: '00000000-0000-4000-a000-000000000001' },
  { bio: 'overwrite' },
  { showNsfw: true },
])('refuses a privacy change with %o', (change) => {
  expect(UpdatePrivacySchema.safeParse({ profilePublic: false }).success).toBe(true)
  expect(UpdatePrivacySchema.safeParse({ profilePublic: false, ...change }).success).toBe(false)
})
