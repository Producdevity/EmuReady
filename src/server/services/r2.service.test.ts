import { NoSuchKey, S3Client } from '@aws-sdk/client-s3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getJson } from './r2.service'

beforeEach(() => {
  vi.stubEnv('R2_ACCOUNT_ID', 'account')
  vi.stubEnv('R2_ACCESS_KEY_ID', 'key')
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

function respondWith(result: () => Promise<unknown>) {
  vi.spyOn(S3Client.prototype, 'send').mockImplementation(result)
}

describe('getJson', () => {
  it('parses the stored object', async () => {
    respondWith(() =>
      Promise.resolve({ Body: { transformToString: () => Promise.resolve('{"apkUrl":"a"}') } }),
    )

    await expect(getJson({ bucket: 'b', key: 'latest.json' })).resolves.toEqual({ apkUrl: 'a' })
  })

  it('returns null when the object does not exist', async () => {
    respondWith(() => Promise.reject(new NoSuchKey({ message: 'missing', $metadata: {} })))

    await expect(getJson({ bucket: 'b', key: 'latest.json' })).resolves.toBeNull()
  })

  it('passes other storage failures on', async () => {
    respondWith(() => Promise.reject(new Error('R2 unavailable')))

    await expect(getJson({ bucket: 'b', key: 'latest.json' })).rejects.toThrow('R2 unavailable')
  })
})
