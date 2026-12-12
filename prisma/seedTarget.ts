const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', 'postgres'])
const POSTGRES_PROTOCOLS = new Set(['postgres:', 'postgresql:'])
// node-postgres lets these query parameters override the host, port and user in the URL.
const TARGET_OVERRIDES = ['host', 'hostaddr', 'port', 'user']

function parseDatabaseUrl(databaseUrl: string) {
  try {
    return new URL(databaseUrl)
  } catch {
    // The parse error carries the whole URL, password included, so it is not kept as the cause.
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL.')
  }
}

/**
 * Seeders overwrite and delete rows, so they only run on a local database unless
 * SEED_REMOTE_DATABASE names the remote one as user@host/database. The user is part of
 * the name because hosted Postgres poolers serve several projects from one host.
 */
export function assertSeedableDatabase(
  databaseUrl: string | undefined,
  allowedRemoteDatabase: string | undefined,
) {
  if (!databaseUrl) throw new Error('DATABASE_URL is not set.')

  const url = parseDatabaseUrl(databaseUrl)
  if (!POSTGRES_PROTOCOLS.has(url.protocol)) {
    throw new Error('DATABASE_URL must be a postgres:// or postgresql:// URL.')
  }
  const overrides = TARGET_OVERRIDES.filter((name) => url.searchParams.has(name))
  if (overrides.length > 0) {
    throw new Error(
      `Refusing to seed: DATABASE_URL sets ${overrides.join(', ')} as query parameters. ` +
        'Put the host, port and user in the URL itself.',
    )
  }
  if (LOCAL_HOSTS.has(url.hostname)) return

  const target = `${decodeURIComponent(url.username)}@${url.host}${url.pathname}`
  if (allowedRemoteDatabase === target) return

  throw new Error(
    `Refusing to seed ${target}: seeders only run on a local database. ` +
      `Never seed production. To seed this database on purpose, set SEED_REMOTE_DATABASE=${target}.`,
  )
}
