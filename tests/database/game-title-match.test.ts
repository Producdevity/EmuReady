import { NextRequest } from 'next/server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { POST } from '@/app/api/mobile/trpc/[trpc]/route'
import {
  MAX_MATCH_TITLES,
  MAX_TITLE_CANDIDATES,
} from '@/features/games/title-match/shared/title-match.schemas'
import { MAX_GAME_TITLE_LENGTH } from '@/schemas/game'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, type Prisma, ReportDeletionReason, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-title-match')
const { db } = fixtures

const TITLES = [
  '1942',
  '1942: Joint Strike',
  'Æon Flux',
  "Baldur's Gate: Dark Alliance",
  'Castlevania: Symphony of the Night',
  'Dark Souls II',
  'Dark Souls III',
  'Final Fantasy',
  'Final Fantasy Tactics',
  'Final Fantasy VII',
  'Final Fantasy X',
  'God of War',
  'God of War (2018)',
  'GoldenEye 007',
  'Mega Man X',
  'Mega Man X4',
  'Metal Gear Solid 2: Sons of Liberty',
  'N+',
  'P.N. 03',
  'Pikmin',
  'Pokémon FireRed Version',
  'Pokémon Sword/Shield',
  'Pokémon X/Y',
  'Ζευς',
  'สามก๊ก ที่รัก',
  'हिन्दी कहानी',
  'ウ゛ァンパイア',
  'Ratchet & Clank',
  'Soul Calibur',
  'Star Fox',
  'The',
  'The Legend of Zelda: Ocarina of Time',
  'The Simpsons: Hit & Run',
  'Tom Clancy’s Splinter Cell',
  'XIII',
  'ゼルダの伝説 夢をみる島',
  'ファイナルファンタジーVII',
]

function callerFor(showNsfw: boolean | null) {
  return mobileGamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: null,
    session:
      showNsfw === null
        ? null
        : {
            user: {
              id: fixtures.nextName('viewer'),
              name: null,
              email: null,
              role: Role.USER,
              permissions: [],
              showNsfw,
            },
          },
  })
}

const visitor = callerFor(null)

let systemId: string

async function createGame(title: string, data: Partial<Prisma.GameUncheckedCreateInput> = {}) {
  return fixtures.createGame({ systemId, title, normalizedTitle: normalizeString(title), ...data })
}

async function candidatesFor(title: string, caller = visitor, system = systemId) {
  const { matches } = await caller.matchTitles({ entries: [{ title, systemId: system }] })
  return matches[0]?.candidates ?? []
}

async function titlesFor(title: string, caller = visitor) {
  return (await candidatesFor(title, caller)).map((candidate) => candidate.title)
}

beforeAll(async () => {
  systemId = (await fixtures.createSystem()).id
  for (const title of TITLES) await createGame(title)
})

afterAll(fixtures.cleanup)

describe('games.matchTitles', () => {
  it.each([
    ['1942', '1942'],
    ['Aeon Flux', 'Æon Flux'],
    ['Baldurs Gate - Dark Alliance', "Baldur's Gate: Dark Alliance"],
    ['CASTLEVANIA - SYMPHONY OF THE NIGHT', 'Castlevania: Symphony of the Night'],
    ['Dark Souls 2', 'Dark Souls II'],
    ['Final Fantasy 7', 'Final Fantasy VII'],
    ['Final Fantasy 10', 'Final Fantasy X'],
    ['Golden Eye 007', 'GoldenEye 007'],
    ['Legend of Zelda, The - Ocarina of Time', 'The Legend of Zelda: Ocarina of Time'],
    ['Zelda - Ocarina of Time', 'The Legend of Zelda: Ocarina of Time'],
    ['Megaman X4', 'Mega Man X4'],
    ['Metal Gear Solid 2', 'Metal Gear Solid 2: Sons of Liberty'],
    ['N Plus', 'N+'],
    ['PN 3', 'P.N. 03'],
    ['Pikmin 1', 'Pikmin'],
    ['Pokemon Fire Red', 'Pokémon FireRed Version'],
    ['Pokemon Shield', 'Pokémon Sword/Shield'],
    ['Pokemon Y', 'Pokémon X/Y'],
    ['ΖΕΥΣ', 'Ζευς'],
    ['สามก๊ก-ที่รัก', 'สามก๊ก ที่รัก'],
    ['हिन्दी: कहानी।', 'हिन्दी कहानी'],
    ['ヴァンパイア', 'ウ゛ァンパイア'],
    ['Ratchet and Clank', 'Ratchet & Clank'],
    ['Simpsons, The - Hit & Run', 'The Simpsons: Hit & Run'],
    ['SoulCalibur', 'Soul Calibur'],
    ['Splinter Cell', 'Tom Clancy’s Splinter Cell'],
    ['Starfox', 'Star Fox'],
    ['The', 'The'],
    ['13', 'XIII'],
    ['ゼルダの伝説 夢をみる島', 'ゼルダの伝説 夢をみる島'],
    ['ファイナルファンタジー 7', 'ファイナルファンタジーVII'],
  ])('finds %s', async (title, expected) => {
    expect((await titlesFor(title))[0]).toBe(expected)
  })

  it('finds a game with and without the year in brackets', async () => {
    const both = ['God of War', 'God of War (2018)']
    expect((await titlesFor('God of War')).toSorted()).toEqual(both)
    expect((await titlesFor('God of War (2018)')).toSorted()).toEqual(both)
  })

  it('puts the other parts of a series last', async () => {
    expect((await titlesFor('Final Fantasy')).slice(0, 2)).toEqual([
      'Final Fantasy',
      'Final Fantasy Tactics',
    ])
  })

  it('answers every entry in request order for its own system', async () => {
    const other = await fixtures.createSystem()
    const elsewhere = await createGame('Pikmin', { systemId: other.id })

    const { matches } = await visitor.matchTitles({
      entries: [
        { title: 'Pikmin', systemId: other.id },
        { title: 'Not a game', systemId },
        { title: '!!!', systemId },
        { title: 'Star Fox', systemId },
        { title: 'Star Fox', systemId },
      ],
    })

    expect(matches.map(({ candidates }) => candidates.map(({ title }) => title))).toEqual([
      ['Pikmin'],
      [],
      [],
      ['Star Fox'],
      ['Star Fox'],
    ])
    expect(matches[0]?.candidates[0]?.id).toBe(elsewhere.id)
  })

  it.each(['%', '_', '!!!', '™'])('finds nothing for %s', async (title) => {
    expect(await candidatesFor(title)).toEqual([])
  })

  it('leaves out pending games, and adult games unless the viewer shows them', async () => {
    await createGame('Hidden Quest', { status: ApprovalStatus.PENDING })
    await createGame('Hidden Quest: After Dark', { isErotic: true })

    expect(await titlesFor('Hidden Quest')).toEqual([])
    expect(await titlesFor('Hidden Quest', callerFor(false))).toEqual([])
    expect(await titlesFor('Hidden Quest', callerFor(true))).toEqual(['Hidden Quest: After Dark'])
  })

  it('counts the approved Handheld Reports the public can see', async () => {
    const catalog = await fixtures.createReportCatalog()
    const deviceId = (await fixtures.createDevice()).id
    const authorId = (await fixtures.createUser()).id
    const banned = await fixtures.createUser()
    await db.userBan.create({ data: { userId: banned.id, reason: 'test' } })
    const quiet = await createGame('Counted Game')
    const busy = await createGame('COUNTED GAME')
    const report = (gameId: string, options: Partial<Prisma.ListingUncheckedCreateInput> = {}) =>
      fixtures.createListing(catalog, { gameId, deviceId }, { authorId, ...options })

    await report(busy.id)
    await report(busy.id)
    await report(quiet.id)
    await report(quiet.id, { status: ApprovalStatus.PENDING })
    await report(quiet.id, { authorId: banned.id })
    await report(quiet.id, {
      deletedAt: new Date(),
      deletionReason: ReportDeletionReason.SPAM,
    })

    const candidates = await candidatesFor('Counted Game')
    expect(candidates.map(({ id, handheldReportCount }) => [id, handheldReportCount])).toEqual([
      [busy.id, 2],
      [quiet.id, 1],
    ])
  })

  it('finds a numbered game in a series longer than the search keeps', async () => {
    const series = (await fixtures.createSystem()).id
    await db.game.createMany({
      data: Array.from({ length: 150 }, (_, index) => `Party ${1900 + index}`)
        .concat('Party 77: The Very Long Subtitle Edition')
        .map((title) => ({ title, normalizedTitle: normalizeString(title), systemId: series })),
    })

    const candidates = await candidatesFor('Party 77', visitor, series)

    expect(candidates).toHaveLength(MAX_TITLE_CANDIDATES)
    expect(candidates[0]?.title).toBe('Party 77: The Very Long Subtitle Edition')
  })

  it('limits the entries and the length of a title', async () => {
    const entry = { title: 'Pikmin', systemId }
    await expect(
      visitor.matchTitles({ entries: Array.from({ length: MAX_MATCH_TITLES + 1 }, () => entry) }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    await expect(candidatesFor('a'.repeat(MAX_GAME_TITLE_LENGTH + 1))).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
  })

  it('answers a full request sent with POST', async () => {
    const entries = Array.from({ length: MAX_MATCH_TITLES }, () => ({ title: 'Pikmin', systemId }))

    const response = await POST(
      new NextRequest('http://localhost/api/mobile/trpc/games.matchTitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ json: { entries } }),
      }),
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    const answer: unknown = await response.json()
    expect(answer).toMatchObject({
      result: {
        data: { json: { matches: entries.map(() => ({ candidates: [{ title: 'Pikmin' }] })) } },
      },
    })
  })
})
