import { DRIVER_SOURCES, isDriverFile } from '@/data/driver-sources'
import {
  buildDriverValue,
  getDriverFilename,
  getDriverLabel,
  SYSTEM_DRIVER_VALUE,
} from '@/features/custom-fields/driver/shared/driver-version'

const sources = new Map(DRIVER_SOURCES.map((source) => [source.name, source]))

export function reportedDriverId(value: unknown): string | null {
  if (value === SYSTEM_DRIVER_VALUE) return 'system'
  if (typeof value !== 'string') return null

  const label = getDriverLabel(value)
  const filename = getDriverFilename(value)
  if (!filename || buildDriverValue(label, filename) !== value) return null
  if (!/^[\w.+()-]+\.(?:zip|adpkg)$/i.test(filename)) return null

  const match = /^\[([^\]]+)\] (\S.*)$/.exec(label)
  if (!match) return null
  const source = sources.get(match[1])
  if (!source || (source.type === 'github-releases' && !isDriverFile(source, filename))) return null
  const variant = / \(([^()]+\.(?:zip|adpkg))\)$/i.exec(label)
  if (variant && variant[1] !== filename) return null
  return buildDriverValue(source.name, filename)
}
