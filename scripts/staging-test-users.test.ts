import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Role } from '@orm'
import type * as NodeFs from 'node:fs'

const STAGING_INSTANCE = 'ins_3LZbEZpzVph8kVCpL6BjiqorT2n'
const TEST_ACCOUNT = { id: 'user_admin', privateMetadata: { stagingTestAccount: true } }
const REAL_ACCOUNT = { id: 'user_real', privateMetadata: {} }

const clerk = vi.hoisted(() => ({
  instance: { get: vi.fn() },
  users: { getUserList: vi.fn(), createUser: vi.fn() },
  signInTokens: { createSignInToken: vi.fn() },
}))

vi.mock('@clerk/backend', () => ({ createClerkClient: () => clerk }))
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof NodeFs>()
  return {
    ...fs,
    existsSync: (path: string) => path === '.env.staging' || fs.existsSync(path),
    readFileSync: (path: string, ...rest: []) =>
      path === '.env.staging'
        ? 'CLERK_SECRET_KEY=sk_test_fixture\n'
        : fs.readFileSync(path, ...rest),
  }
})

const argv = process.argv
const error = vi.spyOn(console, 'error').mockImplementation(() => {})
const output = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
vi.spyOn(console, 'info').mockImplementation(() => {})

async function run(...args: string[]) {
  vi.resetModules()
  process.argv = ['node', 'staging-test-users.ts', ...args]
  await import('./staging-test-users')
}

beforeEach(() => {
  vi.clearAllMocks()
  clerk.instance.get.mockResolvedValue({ id: STAGING_INSTANCE })
  clerk.users.getUserList.mockResolvedValue({ data: [] })
  clerk.users.createUser.mockResolvedValue(TEST_ACCOUNT)
  clerk.signInTokens.createSignInToken.mockResolvedValue({ url: 'https://sign-in.example/token' })
})

afterEach(() => {
  process.argv = argv
  process.exitCode = undefined
})

describe('staging test users', () => {
  it('refuses a secret key from another Clerk instance', async () => {
    clerk.instance.get.mockResolvedValue({ id: 'ins_production' })
    await run('create', 'admin')
    expect(error).toHaveBeenCalledWith(expect.stringContaining('not EmuReady Staging'))
    expect(clerk.users.createUser).not.toHaveBeenCalled()
    expect(process.exitCode).toBe(1)
  })

  it('creates a missing account without a password, with its role and test marker', async () => {
    await run('create', 'super_admin')
    expect(clerk.users.createUser).toHaveBeenCalledWith({
      emailAddress: ['staging-superadmin@example.com'],
      username: 'staging-superadmin',
      skipPasswordRequirement: true,
      publicMetadata: { role: Role.SUPER_ADMIN },
      privateMetadata: { stagingTestAccount: true },
    })
  })

  it('keeps an existing test account', async () => {
    clerk.users.getUserList.mockResolvedValue({ data: [TEST_ACCOUNT] })
    await run('create', 'admin')
    expect(clerk.users.createUser).not.toHaveBeenCalled()
    expect(process.exitCode).toBeUndefined()
  })

  it.each(['create', 'sign-in-link'])(
    '%s refuses a real account with the same email',
    async (command) => {
      clerk.users.getUserList.mockResolvedValue({ data: [REAL_ACCOUNT] })
      await run(command, 'admin')
      expect(error).toHaveBeenCalledWith(expect.stringContaining('is not a test account'))
      expect(clerk.users.createUser).not.toHaveBeenCalled()
      expect(clerk.signInTokens.createSignInToken).not.toHaveBeenCalled()
    },
  )

  it('prints a five-minute sign-in link for a test account', async () => {
    clerk.users.getUserList.mockResolvedValue({ data: [TEST_ACCOUNT] })
    await run('sign-in-link', 'admin')
    expect(clerk.signInTokens.createSignInToken).toHaveBeenCalledWith({
      userId: TEST_ACCOUNT.id,
      expiresInSeconds: 300,
    })
    expect(output).toHaveBeenCalledWith('https://sign-in.example/token\n')
  })
})
