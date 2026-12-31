import { supportsSystem } from '@/app/listings/hooks/useReportTarget'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toCpuOption } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toGpuOption } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { api } from '@/lib/api'
import { findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { getRequestedId, getValidId, LINK_IDS, type LinkId } from './report-link'

export type LinkPart = LinkId | 'config'

export interface ReportLink {
  emulator: EmulatorChoice | null
  device: DeviceChoice | null
  cpu: SelectOption | null
  gpu: SelectOption | null
  /** Still encoded, and only present when the form can fill it in. */
  config: string | null
  failed: LinkPart[]
  reason: string | null
}

export function useReportLink(
  search: Pick<URLSearchParams, 'get'>,
  config: string | null,
): { link: ReportLink; isLoading: boolean } {
  function getQuery(name: LinkId): [{ id: string }, { enabled: boolean }] {
    const id = getValidId(search, name)
    return [{ id: id ?? '' }, { enabled: id !== null }]
  }

  const queries = {
    gameId: api.games.byId.useQuery(...getQuery('gameId')),
    deviceId: api.devices.byId.useQuery(...getQuery('deviceId')),
    cpuId: api.cpus.byId.useQuery(...getQuery('cpuId')),
    gpuId: api.gpus.byId.useQuery(...getQuery('gpuId')),
    emulatorId: api.emulators.byId.useQuery(...getQuery('emulatorId')),
  }
  const game = queries.gameId.data
  const named = queries.emulatorId.data ?? null
  const isUnsupported = Boolean(game && named && !supportsSystem(named, game.system.id))
  const emulator = isUnsupported ? null : named
  const canReadConfig = emulator !== null && findEmulatorConfigType(emulator.name) !== null
  const needsSettings = config !== null && canReadConfig
  const settingsQuery = api.customFieldDefinitions.getByEmulator.useQuery(
    { emulatorId: emulator?.id ?? '' },
    { enabled: needsSettings },
  )
  const canFillInConfig = needsSettings && settingsQuery.data !== undefined

  function hasFailed(name: LinkId): boolean {
    if (getRequestedId(search, name) === null) return false
    return !queries[name].data || (name === 'emulatorId' && isUnsupported)
  }

  function getReason(): string | null {
    if (game && named && isUnsupported) return `${named.name} does not run ${game.system.name}.`
    if (config === null) return null
    if (getRequestedId(search, 'emulatorId') === null) return 'The link names no emulator.'
    if (emulator && !canReadConfig) return `Settings of ${emulator.name} cannot be imported.`
    if (emulator && !canFillInConfig) {
      return `The settings of ${emulator.name} failed to load. Reload the page to try again.`
    }
    return null
  }

  const failed: LinkPart[] = LINK_IDS.filter(hasFailed)
  if (config !== null && !canFillInConfig) failed.push('config')

  return {
    link: {
      emulator,
      device: queries.deviceId.data ?? null,
      cpu: queries.cpuId.data ? toCpuOption(queries.cpuId.data) : null,
      gpu: queries.gpuId.data ? toGpuOption(queries.gpuId.data) : null,
      config: canFillInConfig ? config : null,
      failed,
      reason: getReason(),
    },
    isLoading: [...Object.values(queries), settingsQuery].some((query) => query.isLoading),
  }
}
