import { beforeAll, describe, expect, it } from 'vitest'
import { gamesRouter } from '@/server/api/routers/games'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, Role, type Game, type User } from '@orm/client'
import { createUser, db, nextId, setupNotificationDatabase } from './notifications.fixtures'

setupNotificationDatabase()

let title: string
let adultGame: Game
let regularGame: Game
let member: User
let moderator: User

function session(user: User | null, showNsfw: boolean) {
  if (!user) return null
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: [],
      showNsfw,
    },
  }
}

function web(user: User | null, showNsfw = false) {
  return gamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: session(user, showNsfw),
  })
}

function app(user: User | null, showNsfw = false) {
  return mobileGamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: session(user, showNsfw),
    apiKey: null,
    viewerId: user?.id ?? null,
  })
}

async function listedIds(user: User | null, showNsfw = false) {
  const { games } = await web(user, showNsfw).get({
    search: title,
    listingFilter: 'all',
    limit: 50,
  })
  return games.map((game) => game.id)
}

beforeAll(async () => {
  title = `adult-content-${nextId()}`
  const system = await db.system.create({ data: { name: nextId() } })
  const approved = { systemId: system.id, status: ApprovalStatus.APPROVED }
  adultGame = await db.game.create({
    data: {
      ...approved,
      title: `${title} adult`,
      normalizedTitle: normalizeString(`${title} adult`),
      isErotic: true,
    },
  })
  regularGame = await db.game.create({
    data: {
      ...approved,
      title: `${title} regular`,
      normalizedTitle: normalizeString(`${title} regular`),
    },
  })
  member = await createUser('member')
  moderator = await createUser('moderator', Role.MODERATOR)
})

describe('the website game list', () => {
  it('leaves adult games out for visitors and users who did not opt in', async () => {
    expect(await listedIds(null)).toEqual([regularGame.id])
    expect(await listedIds(member)).toEqual([regularGame.id])
  })

  it('shows adult games to users who opted in and to moderators', async () => {
    expect(await listedIds(member, true)).toEqual(
      expect.arrayContaining([adultGame.id, regularGame.id]),
    )
    expect(await listedIds(moderator)).toEqual(
      expect.arrayContaining([adultGame.id, regularGame.id]),
    )
  })
})

describe('a game page by id', () => {
  it('is not found on the website for an adult game unless the viewer may see it', async () => {
    await expect(web(null).byId({ id: adultGame.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(web(member).byId({ id: adultGame.id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    expect((await web(member, true).byId({ id: adultGame.id })).id).toBe(adultGame.id)
    expect((await web(moderator).byId({ id: adultGame.id })).id).toBe(adultGame.id)
  })

  it('is empty in the app for an adult game unless the viewer may see it', async () => {
    expect(await app(null).byId({ id: adultGame.id })).toBeNull()
    expect(await app(member).byId({ id: adultGame.id })).toBeNull()
    expect((await app(member, true).byId({ id: adultGame.id }))?.id).toBe(adultGame.id)
    expect((await app(null).byId({ id: regularGame.id }))?.id).toBe(regularGame.id)
  })
})
