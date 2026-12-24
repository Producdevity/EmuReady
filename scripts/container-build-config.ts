import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import path from 'node:path'

type Target = { url: string; environment: string; clerkKey: string }

const TARGETS = new Map<string, Target>([
  [
    'refs/heads/master',
    {
      url: 'https://www.emuready.com',
      environment: 'production',
      clerkKey: 'pk_live_Y2xlcmsuZW11cmVhZHkuY29tJA',
    },
  ],
  [
    'refs/heads/staging',
    {
      url: 'https://staging.emuready.com',
      environment: 'staging',
      clerkKey: 'pk_live_Y2xlcmsuc3RhZ2luZy5lbXVyZWFkeS5jb20k',
    },
  ],
])

function isTrimmedLine(value: string): boolean {
  return value === value.trim() && !/[\p{Cc}\p{Cs}]/u.test(value)
}

function publicArguments(dockerfile: string): Set<string> {
  const declared = dockerfile
    .split(/\r\n|\r|\n/)
    .flatMap((line) => /^ARG ([A-Z0-9_]+)/.exec(line)?.[1] ?? [])
  return new Set(
    declared.filter((key) => key.startsWith('NEXT_PUBLIC_') || key === 'NEXT_IMAGE_UNOPTIMIZED'),
  )
}

export function buildArguments(config: unknown, ref: string, dockerfile: string): string[] {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    throw new Error('CONTAINER_PUBLIC_BUILD_ENV must be a JSON object')
  }
  const allowed = publicArguments(dockerfile)
  const values = new Map<string, string>()
  const entries: [string, unknown][] = Object.entries(config)
  if (entries.some(([key]) => !allowed.has(key))) {
    throw new Error('Only public arguments declared in Dockerfile are accepted')
  }
  for (const [key, value] of entries) {
    if (typeof value !== 'string' || !isTrimmedLine(value)) {
      throw new Error('Build values must be trimmed single-line strings')
    }
    values.set(key, value)
  }
  const target = TARGETS.get(ref)
  if (!target) throw new Error('Container images may only be built from master or staging')
  if (
    values.get('NEXT_PUBLIC_APP_URL') !== target.url ||
    values.get('NEXT_PUBLIC_APP_ENV') !== target.environment
  ) {
    throw new Error('Public URL and environment must match the selected branch')
  }
  if (values.get('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY') !== target.clerkKey) {
    throw new Error('Supply the Clerk publishable key of the selected environment')
  }
  return [...values.keys()].sort().flatMap((key) => ['--build-arg', `${key}=${values.get(key)}`])
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (value === undefined) throw new Error(`${name} is not set`)
  return value
}

function parseConfig(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('CONTAINER_PUBLIC_BUILD_ENV must be valid JSON')
  }
}

export function main() {
  const config = parseConfig(requireEnv('PUBLIC_BUILD_ENV'))
  const ref = requireEnv('GITHUB_REF')
  const dockerfile = readFileSync('Dockerfile', 'utf8')
  const buildArgs = buildArguments(config, ref, dockerfile)
  writeFileSync(
    path.join(requireEnv('RUNNER_TEMP'), 'container-build-args'),
    `${buildArgs.join('\0')}\0`,
  )
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    main()
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
