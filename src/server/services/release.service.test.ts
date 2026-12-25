import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { releasesRouter } from '@/server/api/routers/releases'
import { prisma } from '@/server/db'
import { createReleaseService } from './release.service'

const mocks = vi.hoisted(() => ({
  eligible: vi.fn(),
  findById: vi.fn(),
  latest: vi.fn(),
  recordDownload: vi.fn(),
  presignGetObject: vi.fn(),
  presignPutObject: vi.fn(),
  assertIsNew: vi.fn(),
}))

vi.mock('@/lib/env', () => ({
  env: { ENABLE_ANDROID_DOWNLOADS: true, ANDROID_LATEST_APK_URL: 'https://public.test/latest.apk' },
}))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/notifications/events/broadcast-events', () => ({
  recordReleasePublished: vi.fn(),
}))
vi.mock('@/server/services/r2.service', () => ({
  presignGetObject: mocks.presignGetObject,
  presignPutObject: mocks.presignPutObject,
}))
vi.mock('@/server/repositories/entitlements.repository', () => ({
  EntitlementsRepository: class MockEntitlementsRepository {
    eligible = mocks.eligible
  },
}))
vi.mock('@/server/repositories/releases.repository', () => ({
  ReleasesRepository: class MockReleasesRepository {
    assertIsNew = mocks.assertIsNew
    findById = mocks.findById
    latest = mocks.latest
    recordDownload = mocks.recordDownload
  },
}))

const RELEASE = {
  id: 'release',
  channel: 'beta',
  versionCode: 4,
  versionName: '0.4',
  fileKey: 'android/beta/app.apk',
  fileSha256: 'sha',
  sizeBytes: BigInt(42),
  createdAt: new Date('2026-12-01T00:00:00Z'),
  notes: 'Key rotated, see the wiki before the next upload.',
}
const service = createReleaseService(prisma)

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('R2_BUCKET', 'bucket')
  vi.stubEnv('R2_PUBLIC_BASE_URL', 'https://cdn.test')
  mocks.eligible.mockResolvedValue(true)
  mocks.findById.mockResolvedValue(RELEASE)
  mocks.presignGetObject.mockResolvedValue({ url: 'https://signed.test/app.apk' })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('release downloads', () => {
  it('signs a download for an entitled user and records the first forwarded address', async () => {
    const headers = new Headers({ 'x-forwarded-for': '10.0.0.1, 10.0.0.2', 'user-agent': 'test' })

    await expect(service.downloadUrl('user', RELEASE.id, headers)).resolves.toBe(
      'https://signed.test/app.apk',
    )
    expect(mocks.recordDownload).toHaveBeenCalledWith({
      userId: 'user',
      releaseId: RELEASE.id,
      ip: '10.0.0.1',
      userAgent: 'test',
    })
  })

  it('gives a user without an entitlement the public file only', async () => {
    mocks.eligible.mockResolvedValue(false)

    await expect(service.downloadUrl('user', RELEASE.id)).resolves.toBe(
      'https://public.test/latest.apk',
    )
    expect(mocks.presignGetObject).not.toHaveBeenCalled()
    expect(mocks.recordDownload).not.toHaveBeenCalled()
  })

  it('falls back to the public URL when signing is not possible', async () => {
    vi.stubEnv('R2_BUCKET', '')

    await expect(service.downloadUrl('user', RELEASE.id)).resolves.toBe(
      'https://cdn.test/android/beta/app.apk',
    )
  })

  it('offers the beta release when there is no stable one', async () => {
    mocks.latest.mockImplementation((channel: string) =>
      Promise.resolve(channel === 'beta' ? RELEASE : null),
    )

    await expect(service.latest()).resolves.toEqual({
      id: 'release',
      channel: 'beta',
      versionCode: 4,
      versionName: '0.4',
      apkUrl: 'https://cdn.test/android/beta/app.apk',
      sha256: 'sha',
      sizeBytes: 42,
      createdAt: RELEASE.createdAt,
    })
    await expect(service.latest('stable')).resolves.toBeNull()
  })

  it('keeps the internal notes of a release out of the public answer', async () => {
    mocks.latest.mockResolvedValue(RELEASE)

    await expect(service.latest()).resolves.not.toHaveProperty('notes')
    await expect(
      releasesRouter.createCaller({ prisma, headers: new Headers(), session: null }).latest({}),
    ).resolves.not.toHaveProperty('notes')
  })
})

describe('release uploads', () => {
  const build = { channel: 'stable', versionName: '1.15.0', versionCode: 11500 } as const

  it('gives every build a file of its own', async () => {
    mocks.presignPutObject.mockResolvedValue({ url: 'https://signed.test/upload' })

    await expect(service.uploadUrl(build)).resolves.toEqual({
      key: 'android/stable/emuready_1.15.0_11500.apk',
      url: 'https://signed.test/upload',
    })
  })

  it('does not let the file of an existing release be replaced', async () => {
    mocks.assertIsNew.mockRejectedValue(new Error('exists'))

    await expect(service.uploadUrl(build)).rejects.toThrow('exists')
    expect(mocks.presignPutObject).not.toHaveBeenCalled()
  })
})
