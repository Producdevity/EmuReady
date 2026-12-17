import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getMobileApiSchema } from './mobile-schema-registry'

const MOBILE_ROUTERS = join(process.cwd(), 'src/server/api/routers/mobile')

function schemaNamesUsedByMobileRouters(): string[] {
  const names = readdirSync(MOBILE_ROUTERS)
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .flatMap((file) => {
      const content = readFileSync(join(MOBILE_ROUTERS, file), 'utf8')
      return [...content.matchAll(/\.(?:input|output)\((\w+)\)/g)].map((match) => match[1] ?? '')
    })
  return [...new Set(names)].sort()
}

describe('mobile API schema registry', () => {
  it('resolves every input and output schema the app routers name', () => {
    const names = schemaNamesUsedByMobileRouters()
    expect(names.length).toBeGreaterThan(100)
    expect(names.filter((name) => !getMobileApiSchema(name))).toEqual([])
  })
})
