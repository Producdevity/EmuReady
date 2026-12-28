import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, realpathSync } from 'node:fs'
import { parseArgs } from 'node:util'

export const COOLIFY_URL = 'https://coolify.emuready.com/api/v1'
export const IMAGE_NAME = 'ghcr.io/producdevity/emuready'
const TARGETS = new Map([
  ['refs/heads/master', 'https://www.emuready.com'],
  ['refs/heads/staging', 'https://staging.emuready.com'],
])
const REQUEST_TIMEOUT_MS = 30_000
const RETRY_DELAY_MS = 10_000
const DEPLOYMENT_TIMEOUT_MS = 900_000
const HEALTH_ATTEMPTS = 6
const COMMIT_PATTERN = /^[a-f0-9]{40}$/
const COOLIFY_ID_PATTERN = /^[a-zA-Z0-9]{10,64}$/
const IMAGE_TAG_PATTERN = /^sha256-[a-f0-9]{64}$/
const DIGEST_PATTERN = /^sha256:[a-f0-9]{64}$/

export class ReleaseError extends Error {}

class UsageError extends Error {
  constructor() {
    super('Usage: container-deploy.ts --preflight | --image <image> | --schema-digest')
  }
}

type Method = 'GET' | 'PATCH' | 'POST'

export type Requester = {
  request(path: string, method?: Method, payload?: Record<string, unknown>): Promise<unknown>
}

export type Release = {
  ref: string
  revision: string
  applicationUuid: string
  api: Requester
  site: Requester
  approvedSchema?: string
}

export class Client implements Requester {
  readonly #base: string
  readonly #token: string | undefined

  constructor(base: string, token?: string) {
    if (!base.startsWith('https://')) {
      throw new ReleaseError('Releases only talk to HTTPS addresses')
    }
    this.#base = base
    this.#token = token
  }

  async request(
    path: string,
    method: Method = 'GET',
    payload?: Record<string, unknown>,
  ): Promise<unknown> {
    const headers = new Map([['Accept', 'application/json']])
    if (this.#token) {
      if (/[\r\n\0]/.test(this.#token)) throw new ReleaseError('Invalid Coolify token format')
      headers.set('Authorization', `Bearer ${this.#token}`)
    }
    if (payload) headers.set('Content-Type', 'application/json')

    let status = 'unknown'
    let text = ''
    try {
      const response = await fetch(this.#base + path, {
        method,
        headers: [...headers],
        body: payload && JSON.stringify(payload),
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      status = String(response.status)
      text = await response.text()
    } catch {
      throw new ReleaseError(`${method} request failed (HTTP ${status})`)
    }
    if (status !== '200' && !(method === 'PATCH' && status === '201')) {
      throw new ReleaseError(`${method} request failed (HTTP ${status})`)
    }
    try {
      return JSON.parse(text)
    } catch {
      throw new ReleaseError('Expected a JSON response')
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) throw new ReleaseError('Expected a JSON object from Coolify')
  return value
}

function isSet(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0
  if (isRecord(value)) return Object.keys(value).length > 0
  return Boolean(value)
}

function matches(pattern: RegExp, value: unknown): value is string {
  return typeof value === 'string' && pattern.test(value)
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function git(...args: string[]): Buffer {
  const result = spawnSync('git', args, { maxBuffer: Infinity })
  if (result.status !== 0) {
    throw new ReleaseError('Unable to inspect release history or branch head')
  }
  return result.stdout
}

export function schemaDigest(revision: unknown): string {
  if (!matches(COMMIT_PATTERN, revision)) {
    throw new ReleaseError('Expected an immutable source commit')
  }
  const migrations = git('ls-tree', '-r', '-z', revision, '--', 'prisma/migrations')
  if (migrations.length === 0) {
    throw new ReleaseError('Release history does not contain the database migrations')
  }
  return createHash('sha256').update(migrations).digest('hex')
}

function verifyBranchHead(ref: string, revision: string) {
  const remote = git('ls-remote', '--exit-code', 'origin', ref).toString()
  if (remote !== `${revision}\t${ref}\n`) {
    throw new ReleaseError('Branch advanced; refusing to deploy an outdated release')
  }
}

function listsDomain(domains: unknown, expected: string): boolean {
  return (
    typeof domains === 'string' &&
    domains
      .split(',')
      .map((url) => url.trim().replace(/\/+$/, ''))
      .includes(expected)
  )
}

function deployedSchemaDigest(version: unknown): string {
  try {
    return schemaDigest(version)
  } catch (error) {
    if (!(error instanceof ReleaseError)) throw error
    throw new ReleaseError(
      'Cannot verify the deployed source/schema; restore its commit version or fetch its history before releasing',
    )
  }
}

/** Returns the image tag that Coolify currently runs. */
export async function preflight(release: Release): Promise<string> {
  const { ref, revision, applicationUuid, api, site, approvedSchema } = release
  const siteUrl = TARGETS.get(ref)
  if (!siteUrl || !matches(COMMIT_PATTERN, revision)) {
    throw new ReleaseError('Releases require an exact staging or master commit')
  }
  if (!matches(COOLIFY_ID_PATTERN, applicationUuid)) {
    throw new ReleaseError('Set the target environment application UUID')
  }
  verifyBranchHead(ref, revision)

  const application = requireRecord(await api.request(`/applications/${applicationUuid}`))
  if (!listsDomain(application.fqdn, siteUrl)) {
    throw new ReleaseError('Coolify application domains do not match the selected environment')
  }
  const currentTag = application.docker_registry_image_tag
  if (
    application.uuid !== applicationUuid ||
    application.git_branch !== ref.replace(/^refs\/heads\//, '') ||
    application.build_pack !== 'dockerimage' ||
    application.docker_registry_image_name !== IMAGE_NAME ||
    !matches(IMAGE_TAG_PATTERN, currentTag) ||
    application.health_check_path !== '/api/health/ready' ||
    !isSet(application.health_check_enabled) ||
    isSet(application.pre_deployment_command) ||
    isSet(application.post_deployment_command)
  ) {
    throw new ReleaseError('Coolify target does not match the guarded image deployment')
  }

  const variables = await api.request(`/applications/${applicationUuid}/envs`)
  if (!Array.isArray(variables)) {
    throw new ReleaseError('Expected a list of environment variables from Coolify')
  }
  const overridesVersion = variables
    .map(requireRecord)
    .some(
      ({ key, is_runtime }) =>
        (key === 'APP_VERSION' || key === 'NEXT_BUILD_ID') && isSet(is_runtime),
    )
  if (overridesVersion) {
    throw new ReleaseError('Remove runtime version overrides so the image supplies its own commit')
  }

  const deployed = await site.request('/api/health')
  if (!isRecord(deployed) || deployed.status !== 'healthy') {
    throw new ReleaseError('The current application is not healthy; investigate before releasing')
  }
  const desiredSchema = schemaDigest(revision)
  if (
    deployedSchemaDigest(deployed.version) !== desiredSchema &&
    approvedSchema !== desiredSchema
  ) {
    throw new ReleaseError(
      'Database changes require an approved backup and migration before deployment',
    )
  }
  return currentTag
}

async function queueDeployment(api: Requester, applicationUuid: string): Promise<string> {
  const queued = requireRecord(
    await api.request('/deploy', 'POST', { uuid: applicationUuid, force: false }),
  )
  const deployments: unknown[] = Array.isArray(queued.deployments) ? queued.deployments : []
  const [deployment] = deployments
  if (
    deployments.length !== 1 ||
    !isRecord(deployment) ||
    deployment.resource_uuid !== applicationUuid ||
    !matches(COOLIFY_ID_PATTERN, deployment.deployment_uuid)
  ) {
    throw new ReleaseError('Coolify did not queue the requested application deployment')
  }
  return deployment.deployment_uuid
}

async function waitForDeployment(api: Requester, deploymentUuid: string) {
  const deadline = performance.now() + DEPLOYMENT_TIMEOUT_MS
  while (performance.now() < deadline) {
    let deployment: unknown
    try {
      deployment = await api.request(`/deployments/${deploymentUuid}`)
    } catch (error) {
      if (!(error instanceof ReleaseError)) throw error
      console.info(`Deployment status unavailable: ${error.message}; retrying`)
      await sleep(RETRY_DELAY_MS)
      continue
    }
    const { status } = requireRecord(deployment)
    if (status === 'finished') return
    if (status !== 'queued' && status !== 'in_progress') {
      const reported = typeof status === 'string' ? status : 'unknown'
      throw new ReleaseError(`Coolify deployment ended with status ${reported}`)
    }
    await sleep(RETRY_DELAY_MS)
  }
  throw new ReleaseError('Timed out waiting for Coolify; inspect the deployment before retrying')
}

async function findHealthFailures(site: Requester, revision: string): Promise<string[]> {
  const health = await site.request('/api/health')
  const ready = await site.request('/api/health/ready')
  if (!isRecord(health) || !isRecord(ready)) {
    throw new ReleaseError('Expected public health responses to be JSON objects')
  }
  const failures: string[] = []
  if (health.version !== revision) {
    failures.push('release version differs from the expected commit')
  }
  if (health.status !== 'healthy') failures.push('liveness is not healthy')
  if (ready.status !== 'healthy') failures.push('readiness is not healthy')
  return failures
}

async function verifyPublicRelease(site: Requester, revision: string) {
  let lastError = ''
  for (let attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++) {
    try {
      const failures = await findHealthFailures(site, revision)
      if (failures.length === 0) return
      lastError = failures.join('; ')
    } catch (error) {
      if (!(error instanceof ReleaseError)) throw error
      lastError = error.message
    }
    if (attempt < HEALTH_ATTEMPTS) await sleep(RETRY_DELAY_MS)
  }
  throw new ReleaseError(
    `Deployment finished, but public readiness and release version did not match: ${lastError}`,
  )
}

export async function deploy(release: Release, image: string): Promise<string> {
  const { ref, revision, applicationUuid, api, site } = release
  const [name, digest, ...rest] = image.split('@')
  if (name !== IMAGE_NAME || !matches(DIGEST_PATTERN, digest) || rest.length > 0) {
    throw new ReleaseError('Only an immutable EmuReady image digest may be deployed')
  }
  const currentTag = await preflight(release)
  console.info(`Previous image: ${IMAGE_NAME}@${currentTag.replace('sha256-', 'sha256:')}`)
  verifyBranchHead(ref, revision)
  // Coolify restricts the deploy API's docker_tag override to preview deployments.
  await api.request(`/applications/${applicationUuid}`, 'PATCH', {
    docker_registry_image_tag: digest.replace('sha256:', 'sha256-'),
    git_commit_sha: revision,
  })
  const deploymentUuid = await queueDeployment(api, applicationUuid)
  console.info(`Deployment ${deploymentUuid}`)
  await waitForDeployment(api, deploymentUuid)
  await verifyPublicRelease(site, revision)
  return deploymentUuid
}

type Command = { name: 'preflight' } | { name: 'schema-digest' } | { name: 'deploy'; image: string }

function parseOptions(args: string[]) {
  try {
    return parseArgs({
      args,
      options: {
        preflight: { type: 'boolean' },
        image: { type: 'string' },
        'schema-digest': { type: 'boolean' },
      },
    }).values
  } catch {
    throw new UsageError()
  }
}

function parseCommand(args: string[]): Command {
  const values = parseOptions(args)
  const commands: Command[] = []
  if (values.preflight) commands.push({ name: 'preflight' })
  if (values['schema-digest']) commands.push({ name: 'schema-digest' })
  if (values.image !== undefined) commands.push({ name: 'deploy', image: values.image })
  if (commands.length !== 1) throw new UsageError()
  return commands[0]
}

export async function main(args: string[]) {
  const command = parseCommand(args)
  const { env } = process
  const ref = env.GITHUB_REF ?? ''
  const revision = env.GITHUB_SHA ?? ''
  if (command.name === 'schema-digest') {
    console.info(schemaDigest(revision))
    return
  }
  const siteUrl = TARGETS.get(ref)
  if (!siteUrl || !env.COOLIFY_TOKEN) {
    throw new ReleaseError('Set the branch-scoped Coolify deployment credential')
  }
  const release: Release = {
    ref,
    revision,
    applicationUuid: env.COOLIFY_APPLICATION_UUID ?? '',
    api: new Client(COOLIFY_URL, env.COOLIFY_TOKEN),
    site: new Client(siteUrl),
    approvedSchema: env.CONTAINER_APPROVED_SCHEMA_DIGEST,
  }
  if (command.name === 'preflight') {
    await preflight(release)
    console.info('Release target, branch head and database compatibility verified')
    return
  }
  const deploymentUuid = await deploy(release, command.image)
  const summary = `Deployed \`${revision}\` as \`${command.image}\` through Coolify \`${deploymentUuid}\`.`
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `\n${summary}\n`)
  console.info(summary)
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    if (error instanceof ReleaseError) {
      console.error(error.message)
      process.exitCode = 1
    } else if (error instanceof UsageError) {
      console.error(error.message)
      process.exitCode = 2
    } else {
      throw error
    }
  }
}
