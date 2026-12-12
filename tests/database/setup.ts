const databaseUrl = new URL(process.env.DATABASE_URL ?? '')
// node-postgres lets these query parameters override the host, port and user in the URL.
const targetOverrides = ['host', 'hostaddr', 'port', 'user'].filter((name) =>
  databaseUrl.searchParams.has(name),
)

if (
  !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
  databaseUrl.pathname !== '/emuready_test' ||
  targetOverrides.length > 0
) {
  throw new Error('Database tests require the disposable localhost emuready_test database')
}
