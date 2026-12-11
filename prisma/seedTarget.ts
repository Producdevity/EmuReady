const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', 'postgres'])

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

  const url = new URL(databaseUrl)
  if (LOCAL_HOSTS.has(url.hostname)) return

  const target = `${decodeURIComponent(url.username)}@${url.host}${url.pathname}`
  if (allowedRemoteDatabase === target) return

  throw new Error(
    `Refusing to seed ${target}: seeders only run on a local database. ` +
      `Never seed production. To seed this database on purpose, set SEED_REMOTE_DATABASE=${target}.`,
  )
}
