import {
  type AddIgdbGameInput,
  type IgdbGameRow,
  type SearchIgdbGamesInput,
} from '@/features/games/catalog/shared/igdb-game.schemas'
import { DomainError, ERROR_CODES, ResourceError } from '@/lib/errors'
import { createGameMetadata } from '@/schemas/gameMetadata'
import { requireUserActor, type Actor } from '@/server/auth/actor'
import * as igdb from '@/server/igdb'
import { canSeeAdultGames } from '@/server/policies/game-visibility.policy'
import { createCacheKey, igdbSearchCache } from '@/server/utils/cache'
import { RequestLimit } from '@/server/utils/request-limit'
import { type IGDBGame } from '@/types/igdb'
import { getIGDBPlatformId } from '@/utils/system-platform-mapping'
import { normalizeString, normalizeWhitespace } from '@/utils/text'
import { ms } from '@/utils/time'
import { ApprovalStatus, type PrismaClient } from '@orm/client'
import { type FoundIgdbGame, GameCatalogRepository } from './game-catalog.repository'
import { createGameCatalogService, type GameCatalogService } from './game-catalog.service'
import { gameTitleKey } from './game-title-key'

const SEARCH_RESULTS = 20

/** The whole site shares one IGDB key with 4 requests per second. */
export const igdbRequestLimit = new RequestLimit({ max: 30, windowMs: ms.minutes(1) })

export interface IgdbSearchResult extends Pick<
  IgdbGameRow,
  'igdbId' | 'title' | 'year' | 'coverUrl'
> {
  isErotic: boolean
  platformIds: readonly number[]
}

interface WantedGame {
  igdbId: number
  title?: string
  systemId: string
}

export class IgdbGameService {
  constructor(
    private readonly repository: GameCatalogRepository,
    private readonly catalog: GameCatalogService,
  ) {}

  async search(actor: Actor, input: SearchIgdbGamesInput): Promise<{ games: IgdbGameRow[] }> {
    const user = requireUserActor(actor)
    const systems = (await this.repository.listSystems(input.systemId)).flatMap((system) => {
      const platformId = getIGDBPlatformId(system)
      return platformId === null ? [] : [{ ...system, platformId }]
    })
    if (systems.length === 0) return { games: [] }

    const showAdultGames = canSeeAdultGames(user)
    const found = (await searchIgdb(input.query, systems, user.userId)).filter(
      (game) => showAdultGames || !game.isErotic,
    )
    const rows = found.flatMap(({ igdbId, title, year, coverUrl, platformIds }) =>
      systems
        .filter(({ platformId }) => platformIds.includes(platformId))
        .map(({ id, key, name }) => ({
          igdbId,
          title,
          year,
          coverUrl,
          system: { id, key, name },
        })),
    )
    const existing = await this.findExisting(
      rows.map(({ igdbId, title, system }) => ({ igdbId, title, systemId: system.id })),
    )

    return {
      games: rows.flatMap((row, index) => {
        const game = existing[index]
        if (game?.isErotic && !showAdultGames) return []
        return [{ ...row, existing: game ? { id: game.id, status: game.status } : null }]
      }),
    }
  }

  async add(actor: Actor, input: AddIgdbGameInput) {
    const user = requireUserActor(actor)
    const showAdultGames = canSeeAdultGames(user)

    const known = await this.findOne(input)
    if (known && known.status !== ApprovalStatus.REJECTED)
      return this.useExisting(known, showAdultGames)

    const [system] = await this.repository.listSystems(input.systemId)
    if (!system) return ResourceError.system.notFound()

    igdbRequestLimit.consume(user.userId)
    const game = await igdb.getGameById(input.igdbId)
    const platformId = getIGDBPlatformId(system)
    const isOnSystem = game?.platforms?.some((platform) => platform.id === platformId)
    if (!game || !isOnSystem) return ResourceError.game.notFound()

    const isErotic = igdb.isAdultContent(game)
    if (isErotic && !showAdultGames) return ResourceError.game.notFound()

    const wanted = { ...input, title: game.name }
    const sameTitle = await this.findOne(wanted)
    if (sameTitle) return this.useExisting(sameTitle, showAdultGames)

    await this.catalog.assertCanSubmit(user)

    try {
      const { id } = await this.catalog.submit(
        user,
        {
          title: game.name,
          systemId: system.id,
          ...igdb.extractGameImages(game),
          isErotic,
          metadata: createGameMetadata({ igdbId: game.id }),
        },
        system.name,
      )
      return { game: await this.readGame(id), created: true }
    } catch (error) {
      if (!(error instanceof DomainError) || error.kind !== ERROR_CODES.CONFLICT) throw error
      const addedMeanwhile = await this.findOne(wanted)
      if (!addedMeanwhile) throw error
      return this.useExisting(addedMeanwhile, showAdultGames)
    }
  }

  async submissionBalance(actor: Actor) {
    const user = requireUserActor(actor)
    const balance = await this.catalog.submissionBalance(user)
    return {
      canAdd: balance.canSubmitGame,
      buffer: balance.buffer,
      reportsNeeded: balance.reportsNeeded,
    }
  }

  async addedByMe(actor: Actor) {
    const user = requireUserActor(actor)
    return { games: await this.repository.listSubmittedBy(user.userId) }
  }

  private async useExisting(existing: FoundIgdbGame, showAdultGames: boolean) {
    if (existing.isErotic && !showAdultGames) return ResourceError.game.notFound()
    if (existing.status === ApprovalStatus.REJECTED) return ResourceError.game.rejected(existing.id)
    return { game: await this.readGame(existing.id), created: false }
  }

  private async readGame(id: string) {
    return (await this.repository.findForMobile(id)) ?? ResourceError.game.notFound()
  }

  private async findOne(wanted: WantedGame): Promise<FoundIgdbGame | null> {
    const [game] = await this.findExisting([wanted])
    return game
  }

  private async findExisting(wanted: WantedGame[]): Promise<(FoundIgdbGame | null)[]> {
    if (wanted.length === 0) return []
    const keys = wanted.map(({ title }) => (title ? gameTitleKey(title) : ''))
    const found = await this.repository.findForIgdb({
      systemIds: [...new Set(wanted.map(({ systemId }) => systemId))],
      igdbIds: [...new Set(wanted.map(({ igdbId }) => igdbId))],
      titleKeys: [...new Set(keys.filter(Boolean))],
    })

    return wanted.map(({ igdbId, title, systemId }, index) => {
      const matches = found.filter(
        (game) =>
          game.systemId === systemId &&
          (game.igdbId === igdbId ||
            game.title === title ||
            (game.igdbId === null && keys[index] !== '' && game.titleKey === keys[index])),
      )
      return matches.sort((a, b) => rank(a, igdbId) - rank(b, igdbId))[0] ?? null
    })
  }
}

/** A game that can be used comes before a rejected one, then the same IGDB game before a same title. */
function rank(game: FoundIgdbGame, igdbId: number): number {
  const isRejected = game.status === ApprovalStatus.REJECTED
  return Number(isRejected) * 2 + Number(game.igdbId !== igdbId)
}

async function searchIgdb(
  query: string,
  systems: readonly { platformId: number }[],
  userId: string,
): Promise<readonly IgdbSearchResult[]> {
  const platformIds = systems.map(({ platformId }) => platformId)
  const text = normalizeWhitespace(normalizeString(query))
  const cacheKey = createCacheKey('igdb-search', platformIds.join(','), text)
  const cached = igdbSearchCache.get(cacheKey)
  if (cached) return cached

  igdbRequestLimit.consume(userId)
  const { games } = await igdb.searchGames(query, platformIds, SEARCH_RESULTS)
  const results = games.map(toSearchResult)
  igdbSearchCache.set(cacheKey, results)
  return results
}

function toSearchResult(game: IGDBGame): IgdbSearchResult {
  return {
    igdbId: game.id,
    title: game.name,
    year: game.first_release_date
      ? new Date(ms.seconds(game.first_release_date)).getUTCFullYear()
      : null,
    coverUrl: igdb.extractGameImages(game).imageUrl,
    isErotic: igdb.isAdultContent(game),
    platformIds: game.platforms?.map((platform) => platform.id) ?? [],
  }
}

export function createIgdbGameService(prisma: PrismaClient): IgdbGameService {
  return new IgdbGameService(new GameCatalogRepository(prisma), createGameCatalogService(prisma))
}
