import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPrismaClient } from '@/server/prisma-client'
import { createReleaseService } from '@/server/services/release.service'

const r2 = vi.hoisted(() => ({
  objects: new Map<string, unknown>(),
  failDeleteKey: null as string | null,
  failPut: false,
}))

vi.mock('@/server/services/r2.service', () => ({
  getJson: vi.fn((params: { key: string }) => Promise.resolve(r2.objects.get(params.key) ?? null)),
  putJson: vi.fn((params: { key: string; body: unknown }) => {
    if (r2.failPut) return Promise.reject(new Error('R2 unavailable'))
    r2.objects.set(params.key, params.body)
    return Promise.resolve()
  }),
  deleteObject: vi.fn((params: { key: string }) => {
    if (params.key === r2.failDeleteKey) return Promise.reject(new Error('R2 unavailable'))
    r2.objects.delete(params.key)
    return Promise.resolve()
  }),
}))

const db = createPrismaClient()
const service = createReleaseService(db)
const channelPrefix = `test-${randomUUID()}`
let channel: string

async function createRelease(versionCode: number) {
  return db.release.create({
    data: {
      channel,
      versionCode,
      versionName: `1.0.${versionCode}`,
      fileKey: `android/${channel}/app-${versionCode}.apk`,
      fileSha256: 'a'.repeat(64),
      sizeBytes: BigInt(1000 + versionCode),
    },
  })
}

function manifest() {
  return r2.objects.get(`android/${channel}/latest.json`)
}

function advertise(release: { fileKey: string }) {
  r2.objects.set(`android/${channel}/latest.json`, {
    apkUrl: `https://cdn.test/${release.fileKey}`,
  })
}

beforeEach(() => {
  channel = `${channelPrefix}-${randomUUID()}`
  r2.objects.clear()
  r2.failDeleteKey = null
  r2.failPut = false
  vi.stubEnv('R2_BUCKET', 'bucket')
  vi.stubEnv('R2_PUBLIC_BASE_URL', 'https://cdn.test')
})

afterAll(async () => {
  await db.release.deleteMany({ where: { channel: { startsWith: channelPrefix } } })
  await db.$disconnect()
})

describe('deleting a release', () => {
  it('deletes the APK when asked to and reports it', async () => {
    const release = await createRelease(1)
    r2.objects.set(release.fileKey, 'apk')

    const result = await service.delete(release.id, { deleteFile: true })

    expect(result.fileDeleted).toBe(true)
    expect(r2.objects.has(release.fileKey)).toBe(false)
    expect(await db.release.findUnique({ where: { id: release.id } })).toBeNull()
  })

  it('keeps the APK when the admin did not ask to delete it', async () => {
    const release = await createRelease(1)
    r2.objects.set(release.fileKey, 'apk')

    const result = await service.delete(release.id, { deleteFile: false })

    expect(result.fileDeleted).toBe(false)
    expect(r2.objects.has(release.fileKey)).toBe(true)
  })

  it('reports a failed file deletion instead of claiming success', async () => {
    const release = await createRelease(1)
    r2.failDeleteKey = release.fileKey

    const result = await service.delete(release.id, { deleteFile: true })

    expect(result.fileDeleted).toBe(false)
    expect(await db.release.findUnique({ where: { id: release.id } })).toBeNull()
  })

  it('points latest.json at the newest remaining release when the advertised one is deleted', async () => {
    await createRelease(1)
    const previous = await createRelease(2)
    const newest = await createRelease(3)
    advertise(newest)

    const result = await service.delete(newest.id, { deleteFile: false })

    expect(result.latestRepublished).toBe(true)
    expect(manifest()).toMatchObject({
      versionCode: 2,
      apkUrl: `https://cdn.test/${previous.fileKey}`,
    })
  })

  it('leaves latest.json alone when it advertises another release', async () => {
    const older = await createRelease(1)
    const newest = await createRelease(2)
    advertise(newest)

    const result = await service.delete(older.id, { deleteFile: false })

    expect(result.latestRepublished).toBeNull()
    expect(manifest()).toEqual({ apkUrl: `https://cdn.test/${newest.fileKey}` })
  })

  it('repairs latest.json when an older release was published as latest and is deleted', async () => {
    const older = await createRelease(1)
    const newest = await createRelease(2)
    advertise(older)

    const result = await service.delete(older.id, { deleteFile: false })

    expect(result.latestRepublished).toBe(true)
    expect(manifest()).toMatchObject({ apkUrl: `https://cdn.test/${newest.fileKey}` })
  })

  it('does nothing to latest.json when none is published', async () => {
    const only = await createRelease(1)

    const result = await service.delete(only.id, { deleteFile: false })

    expect(result.latestRepublished).toBeNull()
    expect(manifest()).toBeUndefined()
  })

  it('removes latest.json when no release remains', async () => {
    const only = await createRelease(1)
    advertise(only)

    const result = await service.delete(only.id, { deleteFile: false })

    expect(result.latestRepublished).toBe(true)
    expect(manifest()).toBeUndefined()
  })

  it('reports a failed latest.json republish without undoing the deletion', async () => {
    await createRelease(1)
    const newest = await createRelease(2)
    advertise(newest)
    r2.failPut = true

    const result = await service.delete(newest.id, { deleteFile: false })

    expect(result.latestRepublished).toBe(false)
    expect(await db.release.findUnique({ where: { id: newest.id } })).toBeNull()
  })

  it('rejects a release that does not exist', async () => {
    await expect(service.delete(randomUUID(), { deleteFile: true })).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
  })
})

describe('publishing a release as latest', () => {
  it('writes latest.json from the stored release', async () => {
    const release = await createRelease(4)

    await expect(service.publishLatest(release.id)).resolves.toEqual({
      latestUrl: `https://cdn.test/android/${channel}/latest.json`,
    })
    expect(manifest()).toEqual({
      channel,
      versionCode: 4,
      versionName: '1.0.4',
      apkUrl: `https://cdn.test/${release.fileKey}`,
      sha256: 'a'.repeat(64),
      sizeBytes: 1004,
    })
  })

  it('rejects a release that does not exist', async () => {
    await expect(service.publishLatest(randomUUID())).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })
})
