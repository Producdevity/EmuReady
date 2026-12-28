/**
 * Updates the names under which Google lists Android model codes. The app reports such a code
 * ("SM-S938B") and the server looks its name up ("Galaxy S25 Ultra").
 *
 *   pnpm devices:google
 *
 * Devices that Google does not list, or names differently than our device list, belong in
 * src/features/hardware/device/recognition/server/device-corrections.ts.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { format, resolveConfig } from 'prettier'
import { z } from 'zod'
import { comparableName } from '@/features/hardware/device/recognition/shared/comparable-name'

const LIST_URL = 'https://storage.googleapis.com/play_public/supported_devices.csv'
const OUTPUT = join(
  import.meta.dirname,
  '../src/features/hardware/device/recognition/server/google-devices.json',
)
const HEADER = ['Retail Branding', 'Marketing Name', 'Device', 'Model']
/** Fewer means that the download or its format is broken. */
const MIN_ROWS = 40_000

const RowSchema = z.tuple([z.string(), z.string(), z.string(), z.string()])

/** Reads one line, where quotes inside a quoted value are doubled. */
function readCells(line: string): string[] {
  return [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)]
    .slice(0, HEADER.length)
    .map(([, cell = '']) => cell.replace(/^"|"$/g, '').replaceAll('""', '"').trim())
}

function byText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function sortedByName<T>(entries: Map<string, T>): [string, T][] {
  return [...entries].sort(([a], [b]) => byText(a, b))
}

async function main() {
  const response = await fetch(LIST_URL)
  if (!response.ok) throw new Error(`Google answered ${response.status}`)
  const text = new TextDecoder('utf-16le').decode(await response.arrayBuffer())
  const [header, ...lines] = text.split(/\r?\n/).filter((line) => line !== '')
  if (!header || readCells(header).join() !== HEADER.join()) {
    throw new Error(`Google's list has other columns now: ${header}`)
  }
  if (lines.length < MIN_ROWS) throw new Error(`Google's list has only ${lines.length} devices`)

  const brands = new Map<string, Map<string, Set<string>>>()
  for (const line of lines) {
    const [brand, name, , model] = RowSchema.parse(readCells(line))
    const saysNothingNew = [name, brand + name].some(
      (known) => comparableName(known) === comparableName(model),
    )
    if (!brand || !name || !model || saysNothingNew) continue
    const names = brands.get(brand) ?? new Map<string, Set<string>>()
    names.set(name, (names.get(name) ?? new Set()).add(model))
    brands.set(brand, names)
  }

  const output = Object.fromEntries(
    sortedByName(brands).map(([brand, names]) => [
      brand,
      Object.fromEntries(
        sortedByName(names).map(([name, models]) => [name, [...models].sort(byText)]),
      ),
    ]),
  )
  const options = await resolveConfig(OUTPUT)
  writeFileSync(OUTPUT, await format(JSON.stringify(output), { ...options, filepath: OUTPUT }))
  console.info(`${lines.length} devices read, ${brands.size} brands written`)
}

await main()
