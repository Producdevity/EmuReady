// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildArguments, main } from './container-build-config'

const DOCKERFILE = readFileSync('Dockerfile', 'utf8')
const STAGING = {
  NEXT_PUBLIC_APP_URL: 'https://staging.emuready.com',
  NEXT_PUBLIC_APP_ENV: 'staging',
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_Y2xlcmsuc3RhZ2luZy5lbXVyZWFkeS5jb20k',
}
const PRODUCTION = {
  NEXT_PUBLIC_APP_URL: 'https://www.emuready.com',
  NEXT_PUBLIC_APP_ENV: 'production',
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_Y2xlcmsuZW11cmVhZHkuY29tJA',
}
const PINNED_KEYS = [
  'NEXT_PUBLIC_APP_URL',
  'NEXT_PUBLIC_APP_ENV',
  'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY',
] as const

function buildStaging(config: unknown, dockerfile = DOCKERFILE) {
  return buildArguments(config, 'refs/heads/staging', dockerfile)
}

describe('buildArguments', () => {
  it.each([
    { branch: 'master', config: PRODUCTION },
    { branch: 'staging', config: STAGING },
  ])('accepts the $branch configuration in key order', ({ branch, config }) => {
    expect(buildArguments(config, `refs/heads/${branch}`, DOCKERFILE)).toEqual([
      '--build-arg',
      `NEXT_PUBLIC_APP_ENV=${config.NEXT_PUBLIC_APP_ENV}`,
      '--build-arg',
      `NEXT_PUBLIC_APP_URL=${config.NEXT_PUBLIC_APP_URL}`,
      '--build-arg',
      `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${config.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}`,
    ])
  })

  describe.each([
    { branch: 'master', expected: PRODUCTION, other: STAGING },
    { branch: 'staging', expected: STAGING, other: PRODUCTION },
  ])('$branch', ({ branch, expected, other }) => {
    it.each(PINNED_KEYS)('rejects %s of the other environment', (key) => {
      expect(() =>
        buildArguments({ ...expected, [key]: other[key] }, `refs/heads/${branch}`, DOCKERFILE),
      ).toThrow(/must match the selected branch|Clerk publishable key/)
    })
  })

  it.each(PINNED_KEYS)('rejects a configuration without %s', (key) => {
    const { [key]: _omitted, ...config } = STAGING
    expect(() => buildStaging(config)).toThrow()
  })

  it.each([
    'DATABASE_URL',
    'BUILD_DATABASE_URL',
    'CLERK_SECRET_KEY',
    'NEXT_PUBLIC_UNKNOWN',
    'constructor',
  ])('rejects the undeclared or secret argument %s', (key) => {
    expect(() => buildStaging({ ...STAGING, [key]: 'value' })).toThrow('Only public arguments')
  })

  it('rejects a __proto__ key from JSON', () => {
    const config: unknown = JSON.parse(
      JSON.stringify(STAGING).replace('{', '{"__proto__":{"NEXT_PUBLIC_APP_ENV":"staging"},'),
    )
    expect(() => buildStaging(config)).toThrow('Only public arguments')
  })

  it.each([' ', '\t', '\n', '\x1c', '\x1f', '\x85', '\xa0', '\u2028'])(
    'rejects %j around a value',
    (char) => {
      const key = STAGING.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
      for (const value of [char + key, key + char]) {
        expect(() =>
          buildStaging({ ...STAGING, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: value }),
        ).toThrow('trimmed single-line')
      }
    },
  )

  it.each(['\r', '\n', '\0', '\ud800'])('rejects %j inside a value', (char) => {
    expect(() => buildStaging({ ...STAGING, NEXT_PUBLIC_DISCORD_LINK: `a${char}b` })).toThrow(
      'trimmed single-line',
    )
  })

  it.each([[false], [null], [1], [['x']]])('rejects the non-string value %j', (value) => {
    expect(() => buildStaging({ ...STAGING, NEXT_PUBLIC_APP_URL: value })).toThrow(
      'trimmed single-line',
    )
  })

  it.each([[[]], [null], ['text'], [1], [undefined]])('rejects %j as configuration', (config) => {
    expect(() => buildStaging(config)).toThrow('must be a JSON object')
  })

  it.each(['refs/heads/feature', 'refs/heads/staging\n', 'staging', '', '__proto__'])(
    'rejects the ref %j',
    (ref) => {
      expect(() => buildArguments(STAGING, ref, DOCKERFILE)).toThrow('master or staging')
    },
  )

  it('keeps shell metacharacters in a single argument', () => {
    const value = 'spaces $(echo test); *'
    expect(buildStaging({ ...STAGING, NEXT_PUBLIC_DISCORD_LINK: value })).toContain(
      `NEXT_PUBLIC_DISCORD_LINK=${value}`,
    )
  })

  it('accepts an empty optional value', () => {
    expect(buildStaging({ ...STAGING, NEXT_PUBLIC_DISCORD_LINK: '' })).toContain(
      'NEXT_PUBLIC_DISCORD_LINK=',
    )
  })

  it('reads declarations only from the start of a Dockerfile line', () => {
    const declared = PINNED_KEYS.map((key) => `ARG ${key}`).join('\r\n')
    const config = { ...STAGING, NEXT_PUBLIC_EXTRA: 'x' }
    expect(buildStaging(config, `${declared}\nARG NEXT_PUBLIC_EXTRA=default`)).toHaveLength(8)
    for (const line of [
      '# ARG NEXT_PUBLIC_EXTRA',
      ' ARG NEXT_PUBLIC_EXTRA',
      '\u2028ARG NEXT_PUBLIC_EXTRA',
    ]) {
      expect(() => buildStaging(config, `${declared}\n${line}`)).toThrow('Only public arguments')
    }
  })
})

describe('main', () => {
  let folder: string

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'container-build-config-'))
    vi.stubEnv('RUNNER_TEMP', folder)
    vi.stubEnv('GITHUB_REF', 'refs/heads/staging')
    vi.stubEnv('PUBLIC_BUILD_ENV', JSON.stringify(STAGING))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(folder, { recursive: true })
  })

  it('writes NUL-terminated arguments', () => {
    main()
    expect(readFileSync(path.join(folder, 'container-build-args'), 'utf8')).toBe(
      `${buildStaging(STAGING).join('\0')}\0`,
    )
  })

  it.each([
    { name: 'PUBLIC_BUILD_ENV', value: undefined, message: 'PUBLIC_BUILD_ENV is not set' },
    { name: 'PUBLIC_BUILD_ENV', value: '', message: 'must be valid JSON' },
    { name: 'PUBLIC_BUILD_ENV', value: '{', message: 'must be valid JSON' },
    { name: 'GITHUB_REF', value: undefined, message: 'GITHUB_REF is not set' },
    { name: 'GITHUB_REF', value: 'refs/heads/master', message: 'must match the selected branch' },
  ])('writes nothing when $name is $value', ({ name, value, message }) => {
    vi.stubEnv(name, value)
    expect(main).toThrow(message)
    expect(existsSync(path.join(folder, 'container-build-args'))).toBe(false)
  })

  it('needs RUNNER_TEMP', () => {
    vi.stubEnv('RUNNER_TEMP', undefined)
    expect(main).toThrow('RUNNER_TEMP is not set')
  })
})
