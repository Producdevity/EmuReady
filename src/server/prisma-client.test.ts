import { describe, expect, it, vi } from 'vitest'

// Keep the test free of the generated Prisma client and driver adapter.
vi.mock('@orm/client', () => ({ PrismaClient: class {} }))
vi.mock('@prisma/adapter-pg', () => ({ PrismaPg: class {} }))

const { getPoolMax } = await import('./prisma-client')

const LOCAL_DATABASE_URL = 'postgres://u:p@localhost:5432/db'
const LOCAL_IP_DATABASE_URL = 'postgres://u:p@127.0.0.1:5432/db'
const REMOTE_DATABASE_URL = 'postgres://u:p@db.supabase.co:5432/postgres'

describe('getPoolMax', () => {
  it('returns undefined for local hosts (Prisma default pool)', () => {
    expect(getPoolMax(LOCAL_DATABASE_URL)).toBeUndefined()
    expect(getPoolMax(LOCAL_IP_DATABASE_URL)).toBeUndefined()
  })

  it('returns 5 for a remote server', () => {
    expect(getPoolMax(REMOTE_DATABASE_URL)).toBe(5)
  })

  it('honors an explicit connection_limit over the default', () => {
    expect(getPoolMax('postgres://u:p@db.supabase.co:5432/postgres?connection_limit=10')).toBe(10)
  })

  it('ignores invalid connection_limit values and falls back to the default', () => {
    expect(getPoolMax('postgres://u:p@db.supabase.co:5432/postgres?connection_limit=abc')).toBe(5)
    expect(getPoolMax('postgres://u:p@db.supabase.co:5432/postgres?connection_limit=0')).toBe(5)
    expect(getPoolMax('postgres://u:p@db.supabase.co:5432/postgres?connection_limit=-2')).toBe(5)
  })

  it('falls back when the connection string is not parseable', () => {
    expect(getPoolMax('not-a-url')).toBe(5)
  })
})
