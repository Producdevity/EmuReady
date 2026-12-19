import { existsSync, readFileSync } from 'node:fs'
import { parseArgs, parseEnv } from 'node:util'
import { createClerkClient, type ClerkClient, type User } from '@clerk/backend'
import getErrorMessage from '@/utils/getErrorMessage'
import { Role } from '@orm'

const ENV_FILE = '.env.staging'
const CLERK_STAGING_INSTANCE_ID = 'ins_3LZbEZpzVph8kVCpL6BjiqorT2n'

function parseRole(value: string): Role {
  const role = Object.values(Role).find((candidate) => candidate.toLowerCase() === value)
  if (!role) throw new Error(`Unknown role "${value}"`)
  return role
}

function accountOf(role: Role) {
  const username = `staging-${role.toLowerCase().replaceAll('_', '')}`
  return { username, email: `${username}@example.com` }
}

async function connect(): Promise<ClerkClient> {
  if (!existsSync(ENV_FILE)) throw new Error(`${ENV_FILE} is missing`)
  const secretKey = parseEnv(readFileSync(ENV_FILE, 'utf8')).CLERK_SECRET_KEY
  if (!secretKey) throw new Error(`${ENV_FILE} has no CLERK_SECRET_KEY`)
  const clerk = createClerkClient({ secretKey })
  const instance = await clerk.instance.get()
  if (instance.id !== CLERK_STAGING_INSTANCE_ID) {
    throw new Error(`${ENV_FILE} belongs to ${instance.id}, not EmuReady Staging`)
  }
  return clerk
}

async function findTestAccount(clerk: ClerkClient, role: Role): Promise<User | undefined> {
  const { email } = accountOf(role)
  const { data } = await clerk.users.getUserList({ emailAddress: [email] })
  const user = data[0]
  if (user && user.privateMetadata.stagingTestAccount !== true) {
    throw new Error(`${email} exists but is not a test account`)
  }
  return user
}

async function create(clerk: ClerkClient, roles: Role[]) {
  for (const role of roles) {
    const { username, email } = accountOf(role)
    const existing = await findTestAccount(clerk, role)
    const user =
      existing ??
      (await clerk.users.createUser({
        emailAddress: [email],
        username,
        skipPasswordRequirement: true,
        publicMetadata: { role },
        privateMetadata: { stagingTestAccount: true },
      }))
    console.info(`${email}: ${existing ? 'exists' : 'created'} (${user.id})`)
  }
}

async function signInLink(clerk: ClerkClient, role: Role) {
  const user = await findTestAccount(clerk, role)
  if (!user) throw new Error(`No test account for ${role}; run pnpm staging:users:create first`)
  const token = await clerk.signInTokens.createSignInToken({
    userId: user.id,
    expiresInSeconds: 300,
  })
  process.stdout.write(`${token.url}\n`)
}

async function main() {
  const { positionals } = parseArgs({ allowPositionals: true })
  const [command, ...names] = positionals
  const roles = names.map(parseRole)

  if (command === 'create')
    return create(await connect(), roles.length ? roles : Object.values(Role))
  if (command === 'sign-in-link' && roles.length === 1) return signInLink(await connect(), roles[0])
  throw new Error(
    'Usage: pnpm staging:users:create [role...] | pnpm staging:users:sign-in-link <role>',
  )
}

try {
  await main()
} catch (error) {
  console.error(getErrorMessage(error))
  process.exitCode = 1
}
