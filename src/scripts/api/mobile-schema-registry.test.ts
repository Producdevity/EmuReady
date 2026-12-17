import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getMobileApiSchema } from './mobile-schema-registry'

const MOBILE_ROUTERS = join(process.cwd(), 'src/server/api/routers/mobile')

function routerSources(): string[] {
  return readdirSync(MOBILE_ROUTERS)
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => readFileSync(join(MOBILE_ROUTERS, file), 'utf8'))
}

function importedFrom(source: string): Map<string, string> {
  const modules = new Map<string, string>()
  for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) {
    for (const name of (match[1] ?? '').split(',')) {
      const trimmed = name.replace(/^\s*type\s+/, '').trim()
      if (trimmed) modules.set(trimmed, match[2] ?? '')
    }
  }
  return modules
}

function schemaUses(): { name: string; module: string }[] {
  const uses = routerSources().flatMap((source) => {
    const modules = importedFrom(source)
    return [...source.matchAll(/\.(?:input|output)\((\w+)\)/g)].map((match) => ({
      name: match[1] ?? '',
      module: modules.get(match[1] ?? '') ?? '',
    }))
  })
  return [...new Map(uses.map((use) => [`${use.module}#${use.name}`, use])).values()]
}

describe('mobile API schema registry', () => {
  it('documents each app router schema with the schema the router imports', async () => {
    const uses = schemaUses()
    expect(uses.length).toBeGreaterThan(100)

    const wrong: string[] = []
    for (const use of uses) {
      const imported: Record<string, unknown> = await import(use.module)
      if (getMobileApiSchema(use.name, use.module) !== imported[use.name])
        wrong.push(`${use.module}#${use.name}`)
    }
    expect(wrong).toEqual([])
  })
})
