import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@orm/client'

type PrismaClientOptions = NonNullable<ConstructorParameters<typeof PrismaClient>[0]>
type PrismaClientConfig = Omit<PrismaClientOptions, 'adapter' | 'accelerateUrl'>
const LOCAL_DATABASE_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'])
const REMOTE_POOL_MAX = 5

function getDatabaseUrl() {
  const connectionString = process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL is required')
  }

  return connectionString
}

export function getPoolMax(connectionString: string): number | undefined {
  if (!URL.canParse(connectionString)) return REMOTE_POOL_MAX

  const url = new URL(connectionString)
  const limit = Number(url.searchParams.get('connection_limit'))
  if (Number.isInteger(limit) && limit > 0) return limit

  return LOCAL_DATABASE_HOSTS.has(url.hostname.toLowerCase()) ? undefined : REMOTE_POOL_MAX
}

export function createPrismaClient(options?: PrismaClientConfig) {
  const connectionString = getDatabaseUrl()
  const poolMax = getPoolMax(connectionString)

  const adapter = new PrismaPg({
    connectionString,
    ...(poolMax ? { max: poolMax } : {}),
    min: 1,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
  })

  return new PrismaClient({
    ...options,
    adapter,
  })
}
