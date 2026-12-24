import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isTurnstileConfigured,
  verifyTurnstileToken,
} from '@/features/human-verification/server/providers/turnstile'
import {
  HUMAN_VERIFICATION_ERROR_CODES,
  HUMAN_VERIFICATION_TOKEN_MAX_LENGTH,
} from '@/features/human-verification/shared/constants'
import { SpamCheckService } from '@/server/utils/spam-check'
import {
  SpamDetectionService,
  type SpamDetectionConfig,
  type SpamEntityType,
} from '@/server/utils/spamDetection'
import { Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('@/features/human-verification/server/providers/turnstile', () => ({
  getRequestIp: vi.fn(() => undefined),
  isTurnstileConfigured: vi.fn(() => true),
  verifyTurnstileToken: vi.fn(),
}))

const fixtures = createRepositoryFixtures('spam-detection')
const { db } = fixtures

type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let catalog: Catalog
let deviceId: string
let cpuId: string
let gameId: string
let commentListingId: string
let commentPcListingId: string

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  gameId = (await fixtures.createGame()).id
  const owner = await fixtures.createUser()
  commentListingId = (
    await fixtures.createListing(catalog, { gameId, deviceId }, { authorId: owner.id })
  ).id
  commentPcListingId = (
    await fixtures.createPcListing(catalog, { gameId, cpuId }, { authorId: owner.id })
  ).id
})

beforeEach(() => {
  vi.mocked(isTurnstileConfigured).mockReturnValue(true)
  vi.mocked(verifyTurnstileToken).mockResolvedValue({
    success: false,
    errorCodes: ['test-default'],
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

afterAll(fixtures.cleanup)

const CLEAN = 'Normal content'

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60_000)
}

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000)
}

async function createReports(user: User, count: number, notes: string | null = null) {
  const base = { authorId: user.id, notes }
  await db.listing.createMany({
    data: Array.from({ length: count }, () => ({
      ...base,
      gameId,
      deviceId,
      emulatorId: catalog.emulator.id,
      performanceId: catalog.performance.id,
    })),
  })
}

async function createPcReports(user: User, count: number, notes: string | null = null) {
  for (let index = 0; index < count; index += 1) {
    await fixtures.createPcListing(catalog, { gameId, cpuId }, { authorId: user.id, notes })
  }
}

async function createComments(user: User, count: number, content = 'A comment') {
  await db.comment.createMany({
    data: Array.from({ length: count }, () => ({
      userId: user.id,
      listingId: commentListingId,
      content,
    })),
  })
}

async function createPcComments(user: User, count: number, content = 'A comment') {
  await db.pcListingComment.createMany({
    data: Array.from({ length: count }, () => ({
      userId: user.id,
      pcListingId: commentPcListingId,
      content,
    })),
  })
}

async function createSubmittedGames(user: User, titles: string[]) {
  const systemId = (await fixtures.createSystem()).id
  for (const title of titles) {
    await fixtures.createGame({ systemId, title, submittedBy: user.id, submittedAt: new Date() })
  }
}

function detect(
  user: User,
  content: string,
  entityType: SpamEntityType = 'listing',
  config?: SpamDetectionConfig,
) {
  return new SpamDetectionService(db, config).detectSpam({ userId: user.id, content, entityType })
}

describe('rate limiting', () => {
  it('blocks the sixth report within the window', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 5)
    expect(await detect(user, CLEAN)).toMatchObject({
      isSpam: true,
      confidence: 0.95,
      method: 'rate_limiting',
      reason: expect.stringContaining('Too many recent reports'),
    })
  })

  it('allows reports within the limit', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 4)
    expect((await detect(user, CLEAN)).isSpam).toBe(false)
  })

  it('combines handheld and PC reports', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 3)
    await createPcReports(user, 2)
    expect(await detect(user, CLEAN, 'pcListing')).toMatchObject({
      isSpam: true,
      method: 'rate_limiting',
    })
  })

  it('does not count reports from before the window', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 6)
    await db.listing.updateMany({
      where: { authorId: user.id },
      data: { createdAt: minutesAgo(16) },
    })
    expect((await detect(user, CLEAN)).isSpam).toBe(false)
  })

  it('raises the report limit for established accounts', async () => {
    const user = await fixtures.createUser({ createdAt: daysAgo(31) })
    await createReports(user, 5)
    expect((await detect(user, CLEAN)).isSpam).toBe(false)
  })

  it('raises the report limit for trusted accounts but keeps a cap', async () => {
    const user = await fixtures.createUser()
    await db.user.update({ where: { id: user.id }, data: { trustScore: 250 } })
    await createReports(user, 39)
    expect((await detect(user, CLEAN)).isSpam).toBe(false)
    await createReports(user, 1)
    expect((await detect(user, CLEAN)).method).toBe('rate_limiting')
  })

  it('gives staff a higher report limit', async () => {
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    await createReports(moderator, 40)
    expect((await detect(moderator, CLEAN)).isSpam).toBe(false)
  })

  it('limits comments across handheld and PC reports', async () => {
    const user = await fixtures.createUser()
    await createComments(user, 9)
    await createPcComments(user, 1)
    expect(await detect(user, CLEAN, 'comment')).toMatchObject({
      isSpam: true,
      confidence: 0.95,
      method: 'rate_limiting',
      reason: expect.stringContaining('Too many recent comments'),
    })
  })

  it('limits submitted games in a bucket of their own', async () => {
    const user = await fixtures.createUser()
    await createComments(user, 10)
    expect((await detect(user, 'Normal game title', 'game')).isSpam).toBe(false)

    await createSubmittedGames(
      user,
      Array.from({ length: 10 }, (_, index) => `Game ${index}`),
    )
    expect(await detect(user, 'Normal game title', 'game')).toMatchObject({
      isSpam: true,
      method: 'rate_limiting',
      reason: expect.stringContaining('Too many recent games'),
    })
  })

  it('respects a custom limit and window', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 9)
    const config = { rateLimitMax: 10, rateLimitWindow: 10 }
    expect((await detect(user, CLEAN, 'listing', config)).isSpam).toBe(false)
    await createReports(user, 1)
    expect((await detect(user, CLEAN, 'listing', config)).method).toBe('rate_limiting')
  })

  it('can be switched off', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 6)
    expect((await detect(user, CLEAN, 'listing', { enableRateLimiting: false })).isSpam).toBe(false)
  })
})

describe('duplicate detection', () => {
  it('flags the third identical report note', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 3, 'This is spam content')
    expect(await detect(user, 'This is spam content')).toMatchObject({
      isSpam: true,
      confidence: 0.9,
      method: 'duplicate_detection',
      reason: expect.stringContaining('very similar'),
    })
  })

  it('flags repeated comments', async () => {
    const user = await fixtures.createUser()
    await createComments(user, 3, 'Spam comment here')
    expect(await detect(user, 'Spam comment here', 'comment')).toMatchObject({
      isSpam: true,
      confidence: 0.9,
      method: 'duplicate_detection',
    })
  })

  it('combines handheld and PC report notes', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 2, 'Same report notes')
    await createPcReports(user, 1, 'Same report notes')
    expect((await detect(user, 'Same report notes', 'pcListing')).method).toBe(
      'duplicate_detection',
    )
  })

  it('combines handheld and PC comments', async () => {
    const user = await fixtures.createUser()
    await createComments(user, 1, 'Same comment')
    await createPcComments(user, 2, 'Same comment')
    expect((await detect(user, 'Same comment', 'comment')).method).toBe('duplicate_detection')
  })

  it('compares game titles only with other games', async () => {
    const user = await fixtures.createUser()
    await createComments(user, 3, 'Duplicate Game')
    expect((await detect(user, 'Duplicate Game', 'game')).isSpam).toBe(false)

    await createSubmittedGames(user, ['Duplicate Game', 'Duplicate Game!', 'duplicate game'])
    expect((await detect(user, 'Duplicate Game', 'game')).method).toBe('duplicate_detection')
  })

  it('ignores different content and reports without notes', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 1, 'Game runs great on my device')
    await createReports(user, 1, 'Performance is excellent with these settings')
    await createReports(user, 2, null)
    expect((await detect(user, 'Works perfectly with latest driver version')).isSpam).toBe(false)
  })

  it('ignores duplicates older than a day', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 3, 'This is spam content')
    await db.listing.updateMany({ where: { authorId: user.id }, data: { createdAt: daysAgo(2) } })
    expect((await detect(user, 'This is spam content')).isSpam).toBe(false)
  })

  it('can be switched off', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 3, 'This is spam content')
    expect(
      (await detect(user, 'This is spam content', 'listing', { enableDuplicateDetection: false }))
        .isSpam,
    ).toBe(false)
  })
})

describe('content analysis', () => {
  it.each([
    ['THIS IS ALL CAPS AND LOOKS LIKE SPAM!!!', 'excessive capitalization'],
    ['Amazing!!! You must see this!!! So great!!!', 'excessive punctuation'],
    ['Wooooooow this is amaaaaazing!!!!!', 'repeated characters'],
    ['Check out this amazing deal at bit.ly/spam123', 'suspicious shortened URLs'],
    ['GREAT GAME!!! 😀😁😂🤣😃😄😅😆😉😊😋😎😍', 'excessive emoji'],
  ])('flags %s', async (content, reason) => {
    const result = await detect(await fixtures.createUser(), content)
    expect(result).toMatchObject({ isSpam: true, method: 'content_analysis' })
    expect(result.reason).toContain(reason)
  })

  it('combines several signals into a higher confidence', async () => {
    const result = await detect(
      await fixtures.createUser(),
      'CLICK HERE NOW!!!! bit.ly/spam Amaaaaaazing deal!!!',
      'listing',
      { enablePatternMatching: false },
    )
    expect(result.confidence).toBeGreaterThan(0.7)
    expect(result.reason).toContain('repeated characters')
    expect(result.reason).toContain('suspicious shortened URLs')
  })

  it('accepts ordinary content', async () => {
    const user = await fixtures.createUser()
    expect(
      (await detect(user, 'Game runs smoothly at 60fps with these settings. Highly recommended!'))
        .isSpam,
    ).toBe(false)
  })
})

describe('pattern matching', () => {
  it.each([
    ['Click here to get free items', 'listing'],
    ['Buy now and get 50% off', 'listing'],
    ['Cheap meds available online pharmacy', 'comment'],
    ['Visit our casino bonus site and bet real money', 'comment'],
    ['Join our mlm program and work from home', 'comment'],
  ] as const)('flags %s', async (content, entityType) => {
    const result = await detect(await fixtures.createUser(), content, entityType)
    expect(result).toMatchObject({ isSpam: true, method: 'pattern_matching' })
  })

  it('reports the matched pattern with full confidence', async () => {
    const result = await detect(await fixtures.createUser(), 'Click here to get free items')
    expect(result.confidence).toBe(0.99)
    expect(result.reason?.toLowerCase()).toContain('click here')
  })

  it.each([
    'Poker Night runs well, but the casino area dips under 60fps.',
    'This game is great! Performance is excellent on my Steam Deck.',
  ])('accepts %s', async (content) => {
    expect((await detect(await fixtures.createUser(), content)).isSpam).toBe(false)
  })

  it('can be switched off together with content analysis', async () => {
    const result = await detect(
      await fixtures.createUser(),
      'SPAM SPAM SPAM click here buy now!!!',
      'listing',
      { enableContentAnalysis: false, enablePatternMatching: false },
    )
    expect(result.isSpam).toBe(false)
  })
})

describe('edge cases', () => {
  it.each([
    ['empty content', ''],
    ['very short content', 'OK'],
    ['non-latin characters', '¡Hola! ¿Cómo estás? 你好'],
  ])('accepts %s', async (_name, content) => {
    expect((await detect(await fixtures.createUser(), content)).isSpam).toBe(false)
  })
})

describe('SpamCheckService', () => {
  const CHALLENGEABLE = 'Amazing!!! You must see this!!! So great!!!'
  const BLOCKED = 'Click here to get free items'

  function check(
    user: User,
    content: string,
    options: Partial<Parameters<SpamCheckService['check']>[0]> = {},
  ) {
    return new SpamCheckService(db).check({
      userId: user.id,
      content,
      entityType: 'comment',
      ...options,
    })
  }

  it('passes clean content', async () => {
    await expect(check(await fixtures.createUser(), 'Clean content')).resolves.toBeUndefined()
  })

  it('rejects spam as a bad request with the reason', async () => {
    await expect(check(await fixtures.createUser(), BLOCKED)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
      message: expect.stringMatching(/^Spam detected: Spam patterns detected/),
    })
  })

  it('rejects rate limited content as too many requests', async () => {
    const user = await fixtures.createUser()
    await createReports(user, 5)
    await expect(check(user, CLEAN, { entityType: 'listing' })).rejects.toMatchObject({
      kind: 'TOO_MANY_REQUESTS',
      message: expect.stringContaining('Too many recent reports'),
    })
  })

  it('skips the rate limit when it is disabled for end-to-end runs', async () => {
    vi.stubEnv('DISABLE_RATE_LIMIT', 'true')
    const user = await fixtures.createUser()
    await createReports(user, 5)
    await expect(check(user, CLEAN, { entityType: 'listing' })).resolves.toBeUndefined()
  })

  it('rejects duplicate submissions as a bad request', async () => {
    const user = await fixtures.createUser()
    await createComments(user, 3, 'duplicate comment text')
    await expect(check(user, 'duplicate comment text')).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
      message: expect.stringContaining('very similar'),
    })
  })

  it('asks for human verification when challenge mode is on', async () => {
    await expect(
      check(await fixtures.createUser(), CHALLENGEABLE, { challengeMode: 'challenge' }),
    ).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
      details: {
        code: HUMAN_VERIFICATION_ERROR_CODES.REQUIRED,
        provider: 'turnstile',
        action: 'content_submission',
      },
    })
  })

  it('accepts challengeable spam after a valid verification token', async () => {
    vi.mocked(verifyTurnstileToken).mockResolvedValue({ success: true, errorCodes: [] })
    await expect(
      check(await fixtures.createUser(), CHALLENGEABLE, {
        challengeMode: 'challenge',
        humanVerificationToken: 'valid-token',
      }),
    ).resolves.toBeUndefined()
    expect(verifyTurnstileToken).toHaveBeenCalledWith({
      token: 'valid-token',
      remoteIp: undefined,
    })
  })

  it('rejects a token the provider refuses', async () => {
    await expect(
      check(await fixtures.createUser(), CHALLENGEABLE, {
        challengeMode: 'challenge',
        humanVerificationToken: 'bad-token',
      }),
    ).rejects.toMatchObject({ details: { code: HUMAN_VERIFICATION_ERROR_CODES.FAILED } })
  })

  it('rejects oversized tokens without calling the provider', async () => {
    await expect(
      check(await fixtures.createUser(), CHALLENGEABLE, {
        challengeMode: 'challenge',
        humanVerificationToken: 'a'.repeat(HUMAN_VERIFICATION_TOKEN_MAX_LENGTH + 1),
      }),
    ).rejects.toMatchObject({ details: { code: HUMAN_VERIFICATION_ERROR_CODES.FAILED } })
    expect(verifyTurnstileToken).not.toHaveBeenCalled()
  })

  it('does not let a token bypass high-confidence spam', async () => {
    vi.mocked(verifyTurnstileToken).mockResolvedValue({ success: true, errorCodes: [] })
    await expect(
      check(await fixtures.createUser(), BLOCKED, {
        challengeMode: 'challenge',
        humanVerificationToken: 'valid-token',
      }),
    ).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    expect(verifyTurnstileToken).not.toHaveBeenCalled()
  })

  it.each([undefined, 'token'])(
    'fails closed when verification is not configured (token: %s)',
    async (humanVerificationToken) => {
      vi.mocked(isTurnstileConfigured).mockReturnValue(false)
      await expect(
        check(await fixtures.createUser(), CHALLENGEABLE, {
          challengeMode: 'challenge',
          humanVerificationToken,
        }),
      ).rejects.toMatchObject({
        kind: 'INTERNAL_SERVER_ERROR',
        details: { code: HUMAN_VERIFICATION_ERROR_CODES.UNAVAILABLE },
      })
    },
  )
})
