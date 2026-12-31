import { toSettingFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { supportsSystem } from '@/app/listings/hooks/useReportTarget'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { toCpuOption } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toGpuOption } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { type api } from '@/lib/api'
import { findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { type CustomFieldDefinitionWithOptions } from '@/utils/custom-field-validation'
import getErrorMessage from '@/utils/getErrorMessage'
import { type ImportedSettings, readConfig } from './config-import'
import {
  decodeLinkConfig,
  getRequestedId,
  getValidId,
  LINK_IDS,
  type LinkId,
  type LinkSearch,
} from './report-link'

export type ApiUtils = ReturnType<typeof api.useUtils>

export type LinkPart = LinkId | 'config'

interface LinkSettings {
  imported: ImportedSettings | null
  fields: readonly CustomFieldDefinitionWithOptions[]
  importError: string | null
}

export interface ReportLink {
  game: GameChoice | null
  emulator: EmulatorChoice | null
  device: DeviceChoice | null
  cpu: SelectOption | null
  gpu: SelectOption | null
  settings: LinkSettings | null
  failed: LinkPart[]
  reason: string | null
}

interface LinkSources {
  utils: ApiUtils
  getListedDriverValue: (value: string) => Promise<string>
}

export async function loadReportLink(
  sources: LinkSources,
  search: LinkSearch,
  config: string | null,
): Promise<ReportLink> {
  const { utils } = sources

  async function loadPart<T>(name: LinkId, load: (id: string) => Promise<T>): Promise<T | null> {
    const id = getValidId(search, name)
    return id === null ? null : load(id).catch(() => null)
  }

  const [game, device, cpu, gpu, namedEmulator] = await Promise.all([
    loadPart('gameId', (id) => utils.games.byId.fetch({ id })),
    loadPart('deviceId', (id) => utils.devices.byId.fetch({ id })),
    loadPart('cpuId', (id) => utils.cpus.byId.fetch({ id })),
    loadPart('gpuId', (id) => utils.gpus.byId.fetch({ id })),
    loadPart('emulatorId', (id) => utils.emulators.byId.fetch({ id })),
  ])
  const isUnsupported =
    game !== null && namedEmulator !== null && !supportsSystem(namedEmulator, game.system.id)
  const emulator = isUnsupported ? null : namedEmulator

  const found = {
    gameId: game,
    deviceId: device,
    cpuId: cpu,
    gpuId: gpu,
    emulatorId: emulator,
  }
  const failed: LinkPart[] = LINK_IDS.filter(
    (name) => getRequestedId(search, name) !== null && found[name] === null,
  )
  const settings = await loadSettings(sources, config, emulator)
  if (config !== null && !settings) failed.push('config')

  function getReason(): string | null {
    if (isUnsupported) return `${namedEmulator.name} does not run ${game.system.name}.`
    if (config === null || settings) return null
    if (getRequestedId(search, 'emulatorId') === null) return 'The link names no emulator.'
    if (!emulator) return null
    return findEmulatorConfigType(emulator.name)
      ? `The settings of ${emulator.name} failed to load. Reload the page to try again.`
      : `Settings of ${emulator.name} cannot be imported.`
  }

  return {
    game,
    emulator,
    device,
    cpu: cpu && toCpuOption(cpu),
    gpu: gpu && toGpuOption(gpu),
    settings,
    failed,
    reason: getReason(),
  }
}

async function loadSettings(
  { utils, getListedDriverValue }: LinkSources,
  config: string | null,
  emulator: EmulatorChoice | null,
): Promise<LinkSettings | null> {
  const type = emulator && findEmulatorConfigType(emulator.name)
  if (config === null || !type) return null

  const definitions = await utils.customFieldDefinitions.getByEmulator
    .fetch({ emulatorId: emulator.id })
    .catch(() => null)
  if (!definitions) return null

  const fields = toSettingFields(definitions)
  try {
    const text = decodeLinkConfig(config)
    const imported = await readConfig({ type, text, fields, getListedDriverValue })
    return { imported, fields, importError: null }
  } catch (error) {
    return { imported: null, fields, importError: getErrorMessage(error) }
  }
}
