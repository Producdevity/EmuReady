import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'
import { gamesRouter } from '@/server/api/routers/games'
import { searchTitleOf } from '@/test/search-title'
import { ApprovalStatus, type Game } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-search')
const { db, prefix } = fixtures

const COMMON_SCRIPTS = [
  { name: 'Latin', first: 0x01, last: 0x24f },
  { name: 'Greek and Cyrillic', first: 0x370, last: 0x52f },
  { name: 'Hebrew and Arabic', first: 0x591, last: 0x6ff },
  { name: 'Devanagari', first: 0x900, last: 0x97f },
  { name: 'Thai', first: 0xe01, last: 0xe5b },
  { name: 'accented Latin and Greek', first: 0x1e00, last: 0x1fff },
  { name: 'punctuation', first: 0x2000, last: 0x206f },
  { name: 'symbols', first: 0x20a0, last: 0x2bff },
  { name: 'Japanese', first: 0x3000, last: 0x30ff },
  { name: 'Chinese', first: 0x4e00, last: 0x9fff },
  { name: 'Korean', first: 0xac00, last: 0xd7a3 },
  { name: 'full-width', first: 0xff00, last: 0xffef },
  { name: 'emoji', first: 0x1f300, last: 0x1faff },
]

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let systemId: string
let deviceId: string
let cpuId: string
let authorId: string

const visitor = gamesRouter.createCaller({ prisma: db, headers: new Headers(), session: null })

async function createGame(title: string, data: Partial<Game> = {}) {
  const game = await fixtures.createGame({ systemId })
  return db.game.update({
    where: { id: game.id },
    data: { title, ...data, metadata: undefined },
  })
}

async function report(
  gameId: string,
  options: { authorId?: string; status?: ApprovalStatus } = {},
) {
  await fixtures.createListing(catalog, { gameId, deviceId }, { authorId, ...options })
}

async function pcReport(gameId: string) {
  await fixtures.createPcListing(catalog, { gameId, cpuId }, { authorId })
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  systemId = (await fixtures.createSystem()).id
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  authorId = (await fixtures.createUser()).id
})

afterAll(fixtures.cleanup)

describe('games.search', () => {
  it('counts Handheld and PC Reports together and lists the most reported game first', async () => {
    const quiet = await createGame(`${prefix} rank quiet`)
    const busy = await createGame(`${prefix} rank busy`)
    await report(quiet.id)
    await report(busy.id)
    await pcReport(busy.id)

    const { games } = await visitor.search({ query: `${prefix} rank` })

    expect(games.map((game) => [game.id, game.reportCount])).toEqual([
      [busy.id, 2],
      [quiet.id, 1],
    ])
  })

  it('puts the exact title before a game with more reports', async () => {
    const exact = await createGame(`${prefix} exact`)
    const sequel = await createGame(`${prefix} exact 2`)
    await report(sequel.id)

    const { games } = await visitor.search({ query: ` ${prefix.toUpperCase()}  exact ` })

    expect(games.map((game) => game.id)).toEqual([exact.id, sequel.id])
  })

  it.each([
    ['megablade', 'Mega-Blade', 'Megablade Deluxe'],
    ['fantasy 2', 'Fantasy II', 'Fantasy 20'],
    ['fantasy iii', 'Fantasy 3', 'Fantasy III Pixel'],
    ['fantasy 10 2', 'Fantasy X-2', 'Fantasy 10 2 Deluxe'],
  ])('puts the whole title first for %s in any spelling', async (query, whole, longer) => {
    const wholeTitle = await createGame(`${prefix} ranked ${whole}`)
    const longerTitle = await createGame(`${prefix} ranked ${longer}`)
    await report(longerTitle.id)

    const { games } = await visitor.search({ query: `${prefix} ranked ${query}` })

    expect(games.map((game) => game.id)).toEqual([wholeTitle.id, longerTitle.id])
  })

  it('finds words in any order and ignores accents', async () => {
    const game = await createGame(`${prefix} Pokémon Édition`)

    const { games } = await visitor.search({ query: `edition ${prefix} pokemon` })

    expect(games.map((found) => found.id)).toEqual([game.id])
  })

  it.each([
    ["Assassin's Creed", ['assassins creed', 'assassin’s creed', "assassin's creed"]],
    ['Marvel’s Spider-Man 2', ['spiderman 2', 'spider man', 'marvels spiderman ii']],
    ['God of War II', ['god of war 2', 'godofwar ii']],
    ['Final Fantasy X/X-2', ['final fantasy 10', 'final fantasy x-2']],
    ['Pokémon™: Let’s Go!', ['pokemon lets go', 'POKÉMON: LET’S GO!']],
    ['スーパーマリオ64', ['マリオ', 'マリオ64']],
  ])('finds %s however people type it', async (title, queries) => {
    const game = await createGame(`${prefix} ${title}`)

    for (const query of queries) {
      const { games } = await visitor.search({ query: `${prefix} ${query}` })
      expect(games.map(({ id }) => id)).toEqual([game.id])
    }
  })

  it('finds nothing for a word that the title lacks, and for signs alone', async () => {
    await createGame(`${prefix} Spider-Man`)

    expect((await visitor.search({ query: `${prefix} spiderwoman` })).total).toBe(0)
    expect((await visitor.search({ query: '%_' })).total).toBe(0)
  })

  it.each([
    ['Dragon Ball', 'nba'],
    ['Fighting Tactics', 'gta'],
    ['Super Mario Era', 'oera'],
    ['God of War', 'fwar'],
    ['ポケットモンスター・赤', 'ター赤'],
  ])('does not find %s across its words for %s', async (title, query) => {
    await createGame(`${prefix} ${title}`)

    expect(await visitor.search({ query: `${prefix} ${query}` })).toEqual({ games: [], total: 0 })
  })

  it.each([
    ['Dragon Ball', 'dragonball'],
    ['God of War', 'ofwar'],
    ['Half-Life', 'halfli'],
    ['Minecraft', 'craft'],
  ])('finds %s by %s', async (title, query) => {
    const game = await createGame(`${prefix} joined ${title}`)

    const { games } = await visitor.search({ query: `${prefix} joined ${query}` })

    expect(games.map(({ id }) => id)).toEqual([game.id])
  })

  it('puts the typed numeral before the other one', async () => {
    const [ten, x] = [
      await createGame(`${prefix} Mega Man 10`),
      await createGame(`${prefix} Mega Man X`),
    ]
    await report(ten.id)
    const idsFor = async (query: string) =>
      (await visitor.search({ query: `${prefix} mega man ${query}` })).games.map(({ id }) => id)

    await report(x.id)
    await report(ten.id)
    expect(await idsFor('x')).toEqual([x.id, ten.id])
    await report(x.id)
    await report(x.id)
    expect(await idsFor('10')).toEqual([ten.id, x.id])
  })

  it('writes the search title in the database like the server does', async () => {
    const titles = [
      "Assassin's Creed® IV: Black Flag™",
      'NieR:Automata',
      'Brütal Legend',
      'Smørrebrød & Straße',
      'Œuvre – “Æon” (2024) [Demo]',
      'ポケットモンスター・赤',
      '  .hack//G.U.  ',
      'Tom Clancy´s ½ Splinter',
      '***',
      'ΟΔΥΣΣΕΥΣ',
      'Spider🔥Man ❤️ 2️⃣',
      'สามก๊ก ที่รัก',
      'हिन्दी कहानी।',
      'أمير بلاد فارس: الرمال؟',
      'ウ゛ァンパイア',
      Array.from({ length: MAX_SEARCH_LENGTH }, (_, index) => `word${index}`).join(' '),
    ]
    for (const title of titles) {
      const game = await createGame(title, { status: ApprovalStatus.PENDING })
      expect(game.searchTitle).toBe(searchTitleOf(title))
    }
  })

  it.each(COMMON_SCRIPTS)('splits $name in the database like the server', async (script) => {
    const { first, last } = script
    const titles = Array.from({ length: last - first + 1 }, (_, index) =>
      String.fromCodePoint(first + index),
    )
      .filter((character) => /\P{Cn}/u.test(character))
      .map((character) => `one${character}two ${character}`)

    const rows = await db.$queryRaw<{ title: string; searchTitle: string }[]>`
      SELECT title, "gameSearchTitle"(title) AS "searchTitle" FROM unnest(${titles}::text[]) AS title`

    expect(rows).toHaveLength(titles.length)
    expect(rows.filter(({ title, searchTitle }) => searchTitle !== searchTitleOf(title))).toEqual(
      [],
    )
  })

  it('leaves out pending games, adult games, and reports the public cannot see', async () => {
    const banned = await fixtures.createUser()
    await db.userBan.create({ data: { userId: banned.id, reason: 'test' } })
    const visible = await createGame(`${prefix} public`)
    await report(visible.id)
    await report(visible.id, { status: ApprovalStatus.PENDING })
    await report(visible.id, { authorId: banned.id })
    await createGame(`${prefix} public pending`, { status: ApprovalStatus.PENDING })
    await createGame(`${prefix} public adult`, { isErotic: true })

    const { games } = await visitor.search({ query: `${prefix} public` })

    expect(games.map((game) => [game.id, game.reportCount])).toEqual([[visible.id, 1]])
  })

  it('returns at most six games and says how many match', async () => {
    for (const number of [1, 2, 3, 4, 5, 6, 7]) await createGame(`${prefix} many ${number}`)

    const { games, total } = await visitor.search({ query: `${prefix} many` })

    expect(games).toHaveLength(6)
    expect(total).toBe(7)
  })
})
