// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { inspect } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  Client,
  COOLIFY_URL,
  deploy,
  IMAGE_NAME,
  main,
  preflight,
  ReleaseError,
  schemaDigest,
  type Release,
  type Requester,
} from './container-deploy'
import type * as ChildProcess from 'node:child_process'

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }))
const { spawnSync: runProcess } = await vi.importActual<typeof ChildProcess>('node:child_process')

const STAGING = 'refs/heads/staging'
const MASTER = 'refs/heads/master'
const OLD = '1'.repeat(40)
const REVISION = '2'.repeat(40)
const UUID = 'jzfkmcmpz0xat15arcayharg'
const DEPLOYMENT = 'testdeployment1234567890'
const IMAGE = `${IMAGE_NAME}@sha256:${'3'.repeat(64)}`
const TOKEN = 'private-test-token'
// Git hooks set GIT_DIR, which would point these commands at the real repository.
const GIT_ENV = { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH }
const APPLICATION = {
  uuid: UUID,
  git_branch: 'staging',
  fqdn: 'https://staging.emuready.com',
  build_pack: 'dockerimage',
  docker_registry_image_name: IMAGE_NAME,
  docker_registry_image_tag: `sha256-${'4'.repeat(64)}`,
  health_check_path: '/api/health/ready',
  health_check_enabled: true,
}
const HEALTHY = { status: 'healthy' }
const UNAVAILABLE = new ReleaseError('GET request failed (HTTP 503)')

type Reply = { status: number; stdout: string }

let branchHeads: Reply[]
let migrations: Record<string, string>
let application: Record<string, unknown>
let variables: unknown
let queued: unknown
let deployments: unknown[]
let health: unknown[]
let ready: unknown[]

const info = vi.spyOn(console, 'info').mockImplementation(() => {})
const apiRequest = vi.fn<Requester['request']>()
const siteRequest = vi.fn<Requester['request']>()

function next(replies: unknown[]): unknown {
  const reply = replies.length > 1 ? replies.shift() : replies[0]
  if (reply instanceof Error) throw reply
  return reply
}

function branchHead(revision: string, ref = STAGING): Reply {
  return { status: 0, stdout: `${revision}\t${ref}\n` }
}

function processResult({ status, stdout }: Reply) {
  const output = Buffer.from(stdout)
  return {
    pid: 1,
    output: [null, output],
    stdout: output,
    stderr: Buffer.of(),
    status,
    signal: null,
  }
}

function release(overrides: Partial<Release> = {}): Release {
  return {
    ref: STAGING,
    revision: REVISION,
    applicationUuid: UUID,
    api: { request: apiRequest },
    site: { request: siteRequest },
    ...overrides,
  }
}

async function withTimers<T>(promise: Promise<T>): Promise<T> {
  const [result] = await Promise.all([promise, vi.runAllTimersAsync()])
  return result
}

function runDeploy(overrides: Partial<Release> = {}, image = IMAGE) {
  return withTimers(deploy(release(overrides), image))
}

function apiCalls(requestPath: string) {
  return apiRequest.mock.calls.filter(([called]) => called === requestPath)
}

function expectNoWrites() {
  expect(apiRequest.mock.calls.filter(([, method = 'GET']) => method !== 'GET')).toEqual([])
}

beforeEach(() => {
  vi.useFakeTimers()
  branchHeads = [branchHead(REVISION)]
  migrations = { [OLD]: 'same', [REVISION]: 'same' }
  application = { ...APPLICATION }
  variables = []
  queued = { deployments: [{ resource_uuid: UUID, deployment_uuid: DEPLOYMENT }] }
  deployments = [{ status: 'finished' }]
  health = [
    { ...HEALTHY, version: OLD },
    { ...HEALTHY, version: REVISION },
  ]
  ready = [HEALTHY]

  vi.mocked(spawnSync).mockImplementation((_command, args = []) => {
    if (args[0] === 'ls-remote') {
      const head = branchHeads.length > 1 ? branchHeads.shift() : branchHeads[0]
      return processResult(head ?? { status: 2, stdout: '' })
    }
    const stdout = migrations[args[3]]
    return processResult(stdout === undefined ? { status: 128, stdout: '' } : { status: 0, stdout })
  })
  apiRequest.mockImplementation(async (requestPath, method) => {
    if (method === 'PATCH') return {}
    if (requestPath === '/deploy') return next([queued])
    if (requestPath === `/deployments/${DEPLOYMENT}`) return next(deployments)
    return requestPath.endsWith('/envs') ? variables : application
  })
  siteRequest.mockImplementation(async (requestPath) =>
    next(requestPath === '/api/health/ready' ? ready : health),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('deploy', () => {
  it('deploys the exact digest after preflight and checks the public version', async () => {
    await expect(runDeploy()).resolves.toBe(DEPLOYMENT)
    expect(apiRequest.mock.calls.slice(2)).toEqual([
      [
        `/applications/${UUID}`,
        'PATCH',
        { docker_registry_image_tag: `sha256-${'3'.repeat(64)}`, git_commit_sha: REVISION },
      ],
      ['/deploy', 'POST', { uuid: UUID, force: false }],
      [`/deployments/${DEPLOYMENT}`],
    ])
    expect(siteRequest).toHaveBeenCalledTimes(3)
    expect(info).toHaveBeenCalledWith(`Previous image: ${IMAGE_NAME}@sha256:${'4'.repeat(64)}`)
  })

  it.each([
    `${IMAGE_NAME}:latest`,
    `${IMAGE}\n`,
    `${IMAGE}@x`,
    `x${IMAGE}`,
    IMAGE.replace('emuready@', 'other@'),
    '',
  ])('rejects the image %j before contacting Coolify', async (image) => {
    await expect(runDeploy({}, image)).rejects.toThrow('immutable')
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it('rechecks the branch after preflight and before any change', async () => {
    branchHeads = [branchHead(REVISION), branchHead(OLD)]
    await expect(runDeploy()).rejects.toThrow('Branch advanced')
    expect(siteRequest).toHaveBeenCalled()
    expectNoWrites()
  })

  it('deploys master to the production application', async () => {
    branchHeads = [branchHead(REVISION, MASTER)]
    Object.assign(application, {
      git_branch: 'master',
      fqdn: 'https://www.emuready.com,https://emuready.com',
    })
    await expect(runDeploy({ ref: MASTER })).resolves.toBe(DEPLOYMENT)
  })

  it.each([
    [null],
    [[]],
    [{}],
    [{ deployments: null }],
    [{ deployments: [] }],
    [{ deployments: [null] }],
    [{ deployments: { length: 1, 0: { resource_uuid: UUID, deployment_uuid: DEPLOYMENT } } }],
    [{ deployments: [{ deployment_uuid: DEPLOYMENT }] }],
    [{ deployments: [{ resource_uuid: 'another', deployment_uuid: DEPLOYMENT }] }],
    [{ deployments: [{ resource_uuid: UUID }] }],
    [{ deployments: [{ resource_uuid: UUID, deployment_uuid: `${DEPLOYMENT}\n` }] }],
    [{ deployments: Array(2).fill({ resource_uuid: UUID, deployment_uuid: DEPLOYMENT }) }],
  ])('rejects the queue response %j', async (response) => {
    queued = response
    await expect(runDeploy()).rejects.toThrow(ReleaseError)
    expect(apiCalls(`/deployments/${DEPLOYMENT}`)).toEqual([])
  })

  it.each([
    [{ status: 'failed' }, 'status failed'],
    [{ status: null }, 'status unknown'],
    [{}, 'status unknown'],
    [[], 'JSON object'],
    [null, 'JSON object'],
  ])('does not count the deployment response %j as success', async (response, message) => {
    deployments = [response]
    await expect(runDeploy()).rejects.toThrow(message)
    expect(siteRequest).toHaveBeenCalledTimes(1)
  })

  it('keeps polling through running states and a failed status read', async () => {
    deployments = [
      { status: 'queued' },
      UNAVAILABLE,
      { status: 'in_progress' },
      { status: 'finished' },
    ]
    await expect(runDeploy()).resolves.toBe(DEPLOYMENT)
    expect(apiCalls('/deploy')).toHaveLength(1)
    expect(apiCalls(`/deployments/${DEPLOYMENT}`)).toHaveLength(4)
  })

  it.each([
    { name: 'failed status reads', reply: UNAVAILABLE },
    { name: 'a deployment that never finishes', reply: { status: 'in_progress' } },
  ])('stops $name after 15 minutes', async ({ reply }) => {
    deployments = [reply]
    await expect(runDeploy()).rejects.toThrow('Timed out waiting')
    expect(apiCalls('/deploy')).toHaveLength(1)
    expect(apiCalls(`/deployments/${DEPLOYMENT}`)).toHaveLength(90)
  })

  it('does not retry an unexpected error', async () => {
    deployments = [new TypeError('unexpected'), { status: 'finished' }]
    await expect(runDeploy()).rejects.toThrow('unexpected')
    deployments = [{ status: 'finished' }]
    health = [{ ...HEALTHY, version: OLD }, new TypeError('unexpected'), HEALTHY]
    await expect(runDeploy()).rejects.toThrow('unexpected')
  })

  it('does not accept the old public release', async () => {
    health = [{ ...HEALTHY, version: OLD }]
    await expect(runDeploy()).rejects.toThrow('release version did not match')
    expect(siteRequest).toHaveBeenCalledTimes(13)
  })

  it('retries health responses that are not objects without deploying again', async () => {
    health = [{ ...HEALTHY, version: OLD }, [], { ...HEALTHY, version: REVISION }]
    await expect(runDeploy()).resolves.toBe(DEPLOYMENT)
    expect(apiCalls('/deploy')).toHaveLength(1)
  })

  it('reports the last failed health request', async () => {
    health = [{ ...HEALTHY, version: OLD }, UNAVAILABLE]
    await expect(runDeploy()).rejects.toThrow('HTTP 503')
  })

  it('reports the failed health check without its response data', async () => {
    ready = [{ status: 'private-upstream-detail' }]
    await expect(runDeploy()).rejects.toThrow(/did not match: readiness is not healthy$/)
  })
})

describe('preflight', () => {
  async function expectRefused(message: string, overrides: Partial<Release> = {}) {
    await expect(runDeploy(overrides)).rejects.toThrow(message)
    expectNoWrites()
  }

  it.each([
    { ref: 'refs/heads/feature' },
    { ref: 'staging' },
    { ref: `${STAGING}\n` },
    { revision: `${REVISION}\n` },
    { revision: REVISION.slice(1) },
    { revision: 'A'.repeat(40) },
  ])('rejects the release %j', async (overrides) => {
    await expectRefused('exact staging or master commit', overrides)
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it.each(['', 'short', `${UUID}\n`, '../../other', 'a'.repeat(65)])(
    'rejects the application UUID %j',
    async (applicationUuid) => {
      await expectRefused('application UUID', { applicationUuid })
      expect(apiRequest).not.toHaveBeenCalled()
    },
  )

  it.each([
    { name: 'another commit', reply: branchHead(OLD) },
    { name: 'another ref', reply: branchHead(REVISION, MASTER) },
    { name: 'no ref', reply: { status: 0, stdout: '' } },
    {
      name: 'two refs',
      reply: { status: 0, stdout: `${REVISION}\t${STAGING}\n${REVISION}\trefs/x/${STAGING}\n` },
    },
  ])('rejects a remote that reports $name', async ({ reply }) => {
    branchHeads = [reply]
    await expectRefused('Branch advanced')
    expect(apiRequest).not.toHaveBeenCalled()
  })

  it('stops when git fails', async () => {
    branchHeads = [{ status: 2, stdout: branchHead(REVISION).stdout }]
    await expectRefused('Unable to inspect')
  })

  it.each([
    'https://www.emuready.com',
    'https://staging.emuready.com.example',
    'http://staging.emuready.com',
    '',
    null,
    ['https://staging.emuready.com'],
    undefined,
  ])('rejects the domains %j', async (fqdn) => {
    application.fqdn = fqdn
    await expectRefused('domains')
  })

  it('accepts whitespace and trailing slashes around the configured domains', async () => {
    application.fqdn = 'https://other.example, https://staging.emuready.com// '
    await expect(runDeploy()).resolves.toBe(DEPLOYMENT)
  })

  it.each(
    Object.keys(APPLICATION)
      .filter((key) => key !== 'fqdn')
      .flatMap((key) => [
        { key, value: undefined },
        { key, value: null },
      ]),
  )('rejects an application with $key $value', async ({ key, value }) => {
    application[key] = value
    await expectRefused('Coolify target')
  })

  it.each([
    ['uuid', 'another'],
    ['git_branch', 'master'],
    ['build_pack', 'dockerfile'],
    ['docker_registry_image_name', 'ghcr.io/another/image'],
    ['health_check_path', '/api/health'],
    ['health_check_enabled', false],
    ['health_check_enabled', 0],
    ['health_check_enabled', ''],
    ['health_check_enabled', []],
    ['health_check_enabled', {}],
    ['docker_registry_image_tag', 'latest'],
    ['docker_registry_image_tag', `${APPLICATION.docker_registry_image_tag}\n`],
    ['docker_registry_image_tag', [APPLICATION.docker_registry_image_tag]],
    ['pre_deployment_command', 'pnpm db:migrate:deploy'],
    ['post_deployment_command', 'pnpm db:migrate:deploy'],
  ])('rejects an application with %s %j', async (key, value) => {
    application[key] = value
    await expectRefused('Coolify target')
  })

  it.each([[null], ['']])('accepts %j as no deployment command', async (command) => {
    Object.assign(application, {
      pre_deployment_command: command,
      post_deployment_command: command,
    })
    await expect(runDeploy()).resolves.toBe(DEPLOYMENT)
  })

  it.each([[null], [[]], ['text']])('rejects the application response %j', async (response) => {
    apiRequest.mockResolvedValue(response)
    await expectRefused('JSON object')
  })

  it.each(['APP_VERSION', 'NEXT_BUILD_ID'])('rejects a runtime %s override', async (key) => {
    variables = [
      { key: 'OTHER', is_runtime: true },
      { key, is_runtime: 1 },
    ]
    await expectRefused('version overrides')
  })

  it('accepts version variables that are not used at runtime', async () => {
    variables = [{ key: 'APP_VERSION', is_runtime: false }, { key: 'NEXT_BUILD_ID' }]
    await expect(runDeploy()).resolves.toBe(DEPLOYMENT)
  })

  it.each([[null], [{}], [{ data: [] }], ['']])(
    'rejects the environment variables response %j',
    async (response) => {
      variables = response
      await expectRefused('list of environment variables')
    },
  )

  it('rejects environment variables that are not objects', async () => {
    variables = [null]
    await expectRefused('JSON object')
  })

  it.each([[[]], [null], [false], ['healthy'], [{}], [{ status: 'degraded', version: OLD }]])(
    'rejects the public health response %j',
    async (response) => {
      health = [response]
      await expectRefused('not healthy')
      expect(vi.mocked(spawnSync).mock.calls.some(([, args]) => args?.[0] === 'ls-tree')).toBe(
        false,
      )
    },
  )

  it.each(['0.0.0', `${OLD}\n`, null, undefined, 1, '9'.repeat(40)])(
    'does not let a schema approval bypass the unknown live version %j',
    async (version) => {
      health = [{ ...HEALTHY, version }]
      await expectRefused('Cannot verify the deployed source/schema', {
        approvedSchema: schemaDigest(REVISION),
      })
    },
  )

  it('needs the exact approved digest for schema changes', async () => {
    migrations[REVISION] = 'changed'
    const approvedSchema = schemaDigest(REVISION)
    for (const approval of [undefined, '', 'outdated-approval', `${approvedSchema}\n`]) {
      health = [{ ...HEALTHY, version: OLD }]
      await expectRefused('Database changes', { approvedSchema: approval })
    }
    await expect(preflight(release({ approvedSchema }))).resolves.toBe(
      APPLICATION.docker_registry_image_tag,
    )
  })
})

describe('Client', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  function respond(body: BodyInit | null, status = 200) {
    fetchMock.mockResolvedValueOnce(new Response(body, { status }))
  }

  it('sends the token only as a header, without following redirects, within 30 seconds', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    respond('{}')
    await new Client(COOLIFY_URL, TOKEN).request('/deploy', 'POST', { uuid: UUID })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe(`${COOLIFY_URL}/deploy`)
    expect(options).toMatchObject({
      method: 'POST',
      redirect: 'manual',
      body: JSON.stringify({ uuid: UUID }),
      signal: timeout.mock.results[0].value,
    })
    expect(timeout).toHaveBeenCalledWith(30_000)
    expect(Object.fromEntries(new Headers(options?.headers))).toEqual({
      accept: 'application/json',
      authorization: `Bearer ${TOKEN}`,
      'content-type': 'application/json',
    })
  })

  it('sends no credentials or body when it has none', async () => {
    respond('{}')
    await new Client('https://staging.emuready.com').request('/api/health')
    const [, options] = fetchMock.mock.calls[0]
    expect(options?.body).toBeUndefined()
    expect(Object.fromEntries(new Headers(options?.headers))).toEqual({
      accept: 'application/json',
    })
  })

  it.each([
    { method: 'GET', status: 201 },
    { method: 'GET', status: 302 },
    { method: 'POST', status: 201 },
    { method: 'POST', status: 302 },
    { method: 'PATCH', status: 202 },
    { method: 'PATCH', status: 307 },
    { method: 'GET', status: 500 },
  ] as const)('rejects $method with HTTP $status without retrying', async ({ method, status }) => {
    respond('{}', status)
    await expect(new Client(COOLIFY_URL, TOKEN).request('/deploy', method)).rejects.toThrow(
      `${method} request failed (HTTP ${status})`,
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([200, 201])('accepts PATCH with HTTP %i', async (status) => {
    respond('{"ok":true}', status)
    await expect(new Client(COOLIFY_URL).request('/x', 'PATCH', {})).resolves.toEqual({ ok: true })
  })

  it.each(['', 'text', 'NaN'])('rejects the body %j', async (body) => {
    respond(body)
    await expect(new Client(COOLIFY_URL).request('/x')).rejects.toThrow('Expected a JSON response')
  })

  it('hides the cause of a failed request', async () => {
    fetchMock.mockRejectedValue(new TypeError(`fetch failed for ${TOKEN}`))
    const error: unknown = await new Client(COOLIFY_URL, TOKEN)
      .request('/x')
      .catch((reason: unknown) => reason)
    expect(error).toEqual(new ReleaseError('GET request failed (HTTP unknown)'))
    expect(inspect(error)).not.toContain(TOKEN)
  })

  it('rejects a response that breaks off', async () => {
    respond(new ReadableStream({ start: (controller) => controller.error(new Error('timeout')) }))
    await expect(new Client(COOLIFY_URL).request('/x')).rejects.toThrow('request failed (HTTP 200)')
  })

  it('refuses plain HTTP', () => {
    expect(() => new Client('http://coolify.example', TOKEN)).toThrow(ReleaseError)
  })

  it.each(['\r', '\n', '\0'])('rejects a token that contains %j', async (char) => {
    const request = new Client(COOLIFY_URL, `${TOKEN}${char}`).request('/x')
    await expect(request).rejects.toThrow(/^Invalid Coolify token format$/)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('main', () => {
  const fetchMock = vi.fn<typeof fetch>()
  let folder: string
  let summaryFile: string

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'container-deploy-'))
    summaryFile = path.join(folder, 'summary')
    vi.stubEnv('GITHUB_REF', STAGING)
    vi.stubEnv('GITHUB_SHA', REVISION)
    vi.stubEnv('COOLIFY_TOKEN', TOKEN)
    vi.stubEnv('COOLIFY_APPLICATION_UUID', UUID)
    vi.stubEnv('CONTAINER_APPROVED_SCHEMA_DIGEST', undefined)
    vi.stubEnv('GITHUB_STEP_SUMMARY', summaryFile)
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation(async (url, options) => {
      const { origin, pathname } = new URL(new Request(url).url)
      const method =
        options?.method === 'PATCH' || options?.method === 'POST' ? options.method : 'GET'
      return Response.json(
        origin === new URL(COOLIFY_URL).origin
          ? await apiRequest(pathname.replace('/api/v1', ''), method)
          : await siteRequest(pathname),
      )
    })
  })

  afterEach(() => rmSync(folder, { recursive: true }))

  it('deploys, writes the summary and never prints the token', async () => {
    await withTimers(main(['--image', IMAGE]))
    const summary = `Deployed \`${REVISION}\` as \`${IMAGE}\` through Coolify \`${DEPLOYMENT}\`.`
    expect(readFileSync(summaryFile, 'utf8')).toBe(`\n${summary}\n`)
    expect(info).toHaveBeenLastCalledWith(summary)
    expect(JSON.stringify(info.mock.calls)).not.toContain(TOKEN)
  })

  it('changes nothing in preflight mode', async () => {
    await main(['--preflight'])
    expect(info).toHaveBeenLastCalledWith(
      'Release target, branch head and database compatibility verified',
    )
    expectNoWrites()
  })

  it('prints the schema digest without a credential', async () => {
    vi.stubEnv('COOLIFY_TOKEN', undefined)
    await main(['--schema-digest'])
    expect(info).toHaveBeenCalledWith(schemaDigest(REVISION))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'COOLIFY_TOKEN', value: '' },
    { name: 'COOLIFY_TOKEN', value: undefined },
    { name: 'GITHUB_REF', value: 'refs/heads/feature' },
    { name: 'GITHUB_REF', value: undefined },
  ])('stops when $name is $value', async ({ name, value }) => {
    vi.stubEnv(name, value)
    await expect(main(['--preflight'])).rejects.toThrow(
      'branch-scoped Coolify deployment credential',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    [[]],
    [['--image']],
    [['--preflight', '--image', IMAGE]],
    [['--preflight', '--schema-digest']],
    [['--preflight', 'extra']],
    [['--unknown']],
  ])('rejects the arguments %j', async (args) => {
    await expect(main(args)).rejects.toThrow('Usage')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('treats an empty image as a deployment that is refused', async () => {
    await expect(main(['--image', ''])).rejects.toThrow('immutable')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('schemaDigest', () => {
  let folder: string

  function git(...args: string[]) {
    const result = runProcess('git', args, { cwd: folder, env: GIT_ENV })
    if (result.status !== 0) throw new Error(result.stderr.toString())
    return result.stdout.toString().trim()
  }

  function commit(files: Record<string, string>) {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(path.join(folder, path.dirname(name)), { recursive: true })
      writeFileSync(path.join(folder, name), content)
    }
    git('add', '.')
    const settings = ['user.name=Test', 'user.email=test@example.com', 'commit.gpgsign=false']
    git(...settings.flatMap((setting) => ['-c', setting]), 'commit', '--quiet', '-m', 'Test')
    return git('rev-parse', 'HEAD')
  }

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'container-deploy-'))
    git('init', '--quiet')
    vi.mocked(spawnSync).mockImplementation((command, args = []) =>
      runProcess(command, [...args], { cwd: folder, env: GIT_ENV }),
    )
  })

  afterEach(() => rmSync(folder, { recursive: true }))

  it('follows the migrations only', () => {
    const start = commit({
      'prisma/schema.prisma': 'model User {}',
      'prisma/migrations/1_first/migration.sql': 'SELECT 1;',
    })
    const schemaOnly = commit({ 'prisma/schema.prisma': '/// Docs\nmodel User {}' })
    const edited = commit({ 'prisma/migrations/1_first/migration.sql': '-- note\nSELECT 1;' })
    const added = commit({ 'prisma/migrations/2_second/migration.sql': 'SELECT 2;' })

    expect(schemaDigest(schemaOnly)).toBe(schemaDigest(start))
    expect(schemaDigest(edited)).not.toBe(schemaDigest(start))
    expect(schemaDigest(added)).not.toBe(schemaDigest(edited))
  })

  it('hashes the NUL-separated git tree listing', () => {
    const revision = commit({ 'prisma/migrations/1_é/migration.sql': 'SELECT 1;' })
    expect(schemaDigest(revision)).toBe(
      '40e3559744d885afdf56294fb1c40c51b9b86ce29057ab34aadaf7f3346eff2b',
    )
  })

  it('needs migrations', () => {
    const revision = commit({ 'prisma/schema.prisma': 'model User {}' })
    expect(() => schemaDigest(revision)).toThrow('migrations')
  })

  it.each(['HEAD', '', null, undefined, `${'a'.repeat(40)}\n`])(
    'rejects revision %j',
    (revision) => {
      expect(() => schemaDigest(revision)).toThrow('immutable source commit')
      expect(spawnSync).not.toHaveBeenCalled()
    },
  )
})
