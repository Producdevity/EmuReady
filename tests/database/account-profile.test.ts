import { afterAll, describe, expect, it, vi } from 'vitest'
import { AccountIdentityRepository } from '@/features/accounts/server/account-identity.repository'
import { AccountProfileRepository } from '@/features/accounts/server/account-profile.repository'
import { AccountProfileService } from '@/features/accounts/server/account-profile.service'
import { Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('account-profile')
const { db } = fixtures
const updateUser = vi.fn<ConstructorParameters<typeof AccountProfileService>[2]['updateUser']>()
const service = new AccountProfileService(
  new AccountProfileRepository(db),
  new AccountIdentityRepository(db),
  { updateUser },
)

afterAll(fixtures.cleanup)

describe('session', () => {
  it('adds the stored trust score and profile image to the signed-in user', async () => {
    const user = await fixtures.createUser({ role: Role.AUTHOR })
    await db.user.update({
      where: { id: user.id },
      data: { trustScore: 42, profileImage: 'https://example.invalid/me.png' },
    })

    await expect(service.sessionDetails(user.id)).resolves.toEqual({
      trustScore: 42,
      profileImage: 'https://example.invalid/me.png',
    })
  })

  it('falls back to a zero score and no image when the user row is gone', async () => {
    await expect(service.sessionDetails(crypto.randomUUID())).resolves.toEqual({
      trustScore: 0,
      profileImage: null,
    })
  })
})

describe('updateProfile', () => {
  it('sends only the given fields to Clerk and returns the stored account', async () => {
    updateUser.mockClear()
    const user = await fixtures.createUser()

    const result = await service.updateProfile(user.id, { firstName: 'Ada', lastName: '' })

    expect(updateUser).toHaveBeenCalledExactlyOnceWith(user.clerkId, { firstName: 'Ada' })
    expect(result).toEqual({ id: user.id, email: user.email, name: user.name, role: user.role })
  })

  it('does not call Clerk when nothing changes', async () => {
    updateUser.mockClear()
    const user = await fixtures.createUser()

    await service.updateProfile(user.id, {})

    expect(updateUser).not.toHaveBeenCalled()
  })

  it('reports an unknown user as not found without calling Clerk', async () => {
    updateUser.mockClear()

    await expect(
      service.updateProfile(crypto.randomUUID(), { firstName: 'Ada' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(updateUser).not.toHaveBeenCalled()
  })
})
