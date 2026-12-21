/**
 * Moves emulator custom fields between the configs in prisma/seeders/custom-fields/emulators and a
 * database. Every command only reads the database; `pnpm db:seed --custom-field-configs-only`
 * writes the configs to the local one.
 *
 *   pnpm custom-fields export <emulator...> | --all [--from local|staging|production]
 *   pnpm custom-fields diff [emulator...] [--against local|staging|production]
 *   pnpm custom-fields json <emulator>     prints the config for the admin JSON editor
 *   pnpm custom-fields index               updates the list of configs after adding a file by hand
 *
 * The database URL comes from .env.local, .env.staging or .env.production.local.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs, parseEnv } from 'node:util'
import { format, resolveConfig } from 'prettier'
import { z } from 'zod'
import { toConfigSnapshot } from '@/features/emulators/custom-field-config/server/config.mapper'
import { CONFIG_EMULATOR_SELECT } from '@/features/emulators/custom-field-config/server/persistence/config.prisma'
import { CustomFieldConfigSchema } from '@/features/emulators/custom-field-config/shared/config.schemas'
import { createPrismaClient } from '@/server/prisma-client'
import getErrorMessage from '@/utils/getErrorMessage'
import { Prisma } from '@orm/client'
import {
  EXPORTED_HEADER,
  renderEmulatorModule,
  renderIndex,
  repairLegacyFields,
  toModuleName,
} from '../prisma/seeders/custom-fields/codegen'
import { syncCustomFieldConfigs } from '../prisma/seeders/custom-fields/sync'

const EMULATORS_DIR = join(import.meta.dirname, '../prisma/seeders/custom-fields/emulators')
const ENV_FILES = {
  local: '.env.local',
  staging: '.env.staging',
  production: '.env.production.local',
} as const

const ConfigListSchema = z.array(
  z.object({ emulator: z.string(), config: CustomFieldConfigSchema }),
)
const EmulatorModuleSchema = z.object({ customFieldConfigs: ConfigListSchema })
const IndexModuleSchema = z.object({ CUSTOM_FIELD_CONFIGS: ConfigListSchema })

type Environment = keyof typeof ENV_FILES

function isEnvironment(value: string): value is Environment {
  return value in ENV_FILES
}

function connect(environment: string) {
  if (!isEnvironment(environment)) {
    throw new Error(`Unknown database "${environment}". Use ${Object.keys(ENV_FILES).join(', ')}.`)
  }
  const file = ENV_FILES[environment]
  if (!existsSync(file)) throw new Error(`${file} is missing. Copy it into this checkout first.`)
  const url = parseEnv(readFileSync(file, 'utf8')).DATABASE_URL
  if (!url) throw new Error(`${file} has no DATABASE_URL`)
  process.env.DATABASE_URL = url
  const { host, pathname } = new URL(url)
  console.info(`Reading ${environment}: ${host}${pathname}`)
  return createPrismaClient()
}

/** Each emulator config is a file, or a folder with an index.ts, exporting `customFieldConfigs`. */
function listModules() {
  return readdirSync(EMULATORS_DIR, { withFileTypes: true })
    .flatMap((entry) => {
      if (entry.isDirectory()) {
        const path = join(EMULATORS_DIR, entry.name, 'index.ts')
        return existsSync(path) ? [{ module: entry.name, path }] : []
      }
      return entry.name.endsWith('.ts') && entry.name !== 'index.ts'
        ? [{ module: entry.name.slice(0, -3), path: join(EMULATORS_DIR, entry.name) }]
        : []
    })
    .sort((a, b) => a.module.localeCompare(b.module))
}

function loadModules() {
  return Promise.all(
    listModules().map(async ({ module, path }) => {
      const loaded = EmulatorModuleSchema.parse(await import(path))
      return {
        module,
        exported: readFileSync(path, 'utf8').startsWith(EXPORTED_HEADER),
        configs: loaded.customFieldConfigs,
      }
    }),
  )
}

async function loadCodeConfigs() {
  return IndexModuleSchema.parse(await import(join(EMULATORS_DIR, 'index.ts'))).CUSTOM_FIELD_CONFIGS
}

async function writeFormatted(path: string, source: string) {
  const options = await resolveConfig(path)
  writeFileSync(path, await format(source, { ...options, filepath: path }))
  console.info(`Wrote ${relative(process.cwd(), path)}`)
}

async function writeIndex() {
  await writeFormatted(
    join(EMULATORS_DIR, 'index.ts'),
    renderIndex(listModules().map((item) => item.module)),
  )
}

async function exportConfigs(names: string[], all: boolean, environment: string) {
  const prisma = connect(environment)
  try {
    const records = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`
      return tx.emulator.findMany({
        where: all ? {} : { name: { in: names } },
        select: { name: true, ...CONFIG_EMULATOR_SELECT },
        orderBy: { name: Prisma.SortOrder.asc },
      })
    })
    const found = new Set(records.map((record) => record.name))
    const unknown = names.filter((name) => !found.has(name))
    if (unknown.length > 0) throw new Error(`Not in ${environment}: ${unknown.join(', ')}`)

    const owners = new Map(
      (await loadModules()).flatMap((item) =>
        item.configs.map((config) => [config.emulator, item] as const),
      ),
    )
    const failed: string[] = []
    for (const record of records) {
      const owner = owners.get(record.name)
      if (owner && !owner.exported) {
        console.warn(
          `${record.name}: skipped, ${owner.module} is written by hand. Compare it with \`pnpm custom-fields diff "${record.name}" --against ${environment}\`.`,
        )
        continue
      }
      if (record.customFieldDefinitions.length === 0) continue
      const moduleName = toModuleName(record.name)
      if (owner && owner.module !== moduleName) {
        throw new Error(`${record.name} is in ${owner.module}, expected ${moduleName}`)
      }
      const repaired = repairLegacyFields(record)
      for (const repair of repaired.repairs) console.warn(`${record.name}: ${repair}`)
      try {
        const { configuration } = toConfigSnapshot(repaired.record)
        await writeFormatted(
          join(EMULATORS_DIR, `${moduleName}.ts`),
          renderEmulatorModule(record.name, configuration),
        )
      } catch (error) {
        failed.push(record.name)
        console.error(`${record.name}: not exported. ${getErrorMessage(error)}`)
      }
    }
    await writeIndex()
    if (failed.length > 0) throw new Error(`Not exported: ${failed.join(', ')}`)
  } finally {
    await prisma.$disconnect()
  }
}

async function diffConfigs(names: string[], environment: string) {
  const CUSTOM_FIELD_CONFIGS = await loadCodeConfigs()
  const configs =
    names.length > 0
      ? CUSTOM_FIELD_CONFIGS.filter((item) => names.includes(item.emulator))
      : CUSTOM_FIELD_CONFIGS
  const missing = names.filter((name) => !configs.some((item) => item.emulator === name))
  if (missing.length > 0) throw new Error(`No config in code for: ${missing.join(', ')}`)

  const prisma = connect(environment)
  try {
    await syncCustomFieldConfigs(prisma, configs, { dryRun: true })
    if (names.length === 0) {
      const inDatabase = await prisma.emulator.findMany({
        where: {
          customFieldDefinitions: { some: {} },
          name: { notIn: CUSTOM_FIELD_CONFIGS.map((item) => item.emulator) },
        },
        select: { name: true },
        orderBy: { name: Prisma.SortOrder.asc },
      })
      if (inDatabase.length > 0) {
        console.info(`Only in ${environment}: ${inDatabase.map((item) => item.name).join(', ')}`)
      }
    }
  } finally {
    await prisma.$disconnect()
  }
}

async function printJson(name: string) {
  const item = (await loadCodeConfigs()).find((config) => config.emulator === name)
  if (!item) throw new Error(`No config in code for ${name}`)
  process.stdout.write(`${JSON.stringify(item.config, null, 2)}\n`)
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      all: { type: 'boolean', default: false },
      from: { type: 'string', default: 'local' },
      against: { type: 'string', default: 'local' },
    },
  })
  const [command, ...names] = positionals

  if (command === 'export') {
    if (names.length === 0 && !values.all) throw new Error('Name an emulator or pass --all')
    return exportConfigs(names, values.all, values.from)
  }
  if (command === 'diff') return diffConfigs(names, values.against)
  if (command === 'json' && names.length === 1) return printJson(names[0])
  if (command === 'index') return writeIndex()
  throw new Error('Usage: pnpm custom-fields export|diff|json|index (see scripts/custom-fields.ts)')
}

main().catch((error: unknown) => {
  console.error(getErrorMessage(error))
  process.exitCode = 1
})
