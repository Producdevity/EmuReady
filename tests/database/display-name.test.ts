import { afterAll, describe, expect, it, vi } from 'vitest'
import { mobilePreferencesRouter } from '@/server/api/routers/mobile/preferences'
import { SessionUsersRepository } from '@/server/repositories/session-users.repository'
import { Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('display-name')
const { db } = fixtures
const prefix = `Name${Date.now().toString(36)}`
const clerkIds: string[] = []

afterAll(async () => {
  await db.user.deleteMany({ where: { clerkId: { in: clerkIds } } })
  await fixtures.cleanup()
})

async function signUp(username: string | null) {
  const clerkId = `clerk-${crypto.randomUUID()}`
  clerkIds.push(clerkId)
  return new SessionUsersRepository(db).createForClerkUser({
    clerkId,
    email: `${clerkId}@example.com`,
    username,
    profileImage: null,
  })
}

describe('first display name', () => {
  it('keeps the capitals of the username', async () => {
    const user = await signUp(`${prefix}-Capitals`)
    expect(user).toMatchObject({ name: `${prefix}-Capitals`, role: Role.USER })
  })

  it('treats an underscore as an ordinary character', async () => {
    await signUp(`${prefix}-ab`)
    expect((await signUp(`${prefix}_ab`)).name).toBe(`${prefix}_ab`)
    expect((await signUp(`${prefix}_AB`)).name).toBeNull()
  })

  it('stays empty when there is no username or someone already uses it', async () => {
    await signUp(`${prefix}-Taken`)
    expect((await signUp(`${prefix}-taken`)).name).toBeNull()
    expect((await signUp(null)).name).toBeNull()
  })
})

describe('changing it in the app', () => {
  function caller({ id, name, email, role }: User) {
    return mobilePreferencesRouter.createCaller({
      prisma: db,
      headers: new Headers(),
      apiKey: null,
      viewerId: id,
      session: { user: { id, name, email, role, permissions: [], showNsfw: false } },
    })
  }

  it('saves capitals and a clean bio', async () => {
    const user = await fixtures.createUser({ name: `${prefix}-mine` })
    await expect(
      caller(user).updateProfile({ name: ` ${prefix}-Mine `, bio: '<i>Hi</i>' }),
    ).resolves.toEqual({
      id: user.id,
      name: `${prefix}-Mine`,
      bio: 'Hi',
      createdAt: user.createdAt,
    })
  })

  it('treats both ways to write an accent as the same name', async () => {
    await fixtures.createUser({ name: `${prefix}-Jos\u00e9` })
    const user = await fixtures.createUser({ name: `${prefix}-third` })
    await expect(
      caller(user).updateProfile({ name: `${prefix}-Jose\u0301` }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('refuses a name that differs only in capitals from another one', async () => {
    await fixtures.createUser({ name: `${prefix}-Other` })
    const user = await fixtures.createUser({ name: `${prefix}-second` })
    await expect(caller(user).updateProfile({ name: `${prefix}-OTHER` })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
  })
})
