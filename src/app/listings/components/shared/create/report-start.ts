import { supportsSystem } from '@/app/listings/hooks/useReportTarget'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type GameChoice } from '@/features/games/client/hooks/useGameOptions'
import { type ListingType } from '@/schemas/common'
import { getCustomFieldFormValues } from '@/utils/custom-fields'
import { type ImportSummary, summarizeImport } from './config-import'
import { getLastSettings, type LastReports } from './last-reports'
import { type ReportLink } from './load-report-link'
import { DEFAULT_PC_HARDWARE } from './pc-hardware'
import { type CustomFieldAnswers } from './report-create.types'
import { type ReportDraft } from './report-draft.schemas'
import { type ReportSources } from './useReportSources'

export interface ReportStart extends Pick<
  ReportDraft,
  'game' | 'emulator' | 'device' | 'pcParts' | 'values'
> {
  linkAnswers: CustomFieldAnswers
  importSummary: ImportSummary | null
  importError: string | null
}

export function startWithDraft(draft: ReportDraft, link: ReportLink): ReportStart {
  const linkAnswers = link.settings?.imported?.answers ?? []
  return { ...draft, linkAnswers, importSummary: null, importError: null }
}

export function startNew(reportType: ListingType, sources: ReportSources): ReportStart {
  const { lastReports, link } = sources
  const { game } = link
  const emulator = link.emulator ?? (game && getSuggestedEmulator(reportType, sources, game))
  const { pcParts, pcValues } = getPcStart(lastReports, link)
  const device = getDevice(sources)
  const { answers, ...settings } = getSettingsStart(reportType, lastReports, link)

  return {
    game,
    emulator,
    device,
    pcParts,
    values: {
      ...pcValues,
      gameId: game?.id ?? '',
      deviceId: device?.id ?? '',
      emulatorId: emulator?.id ?? '',
      performanceId: undefined,
      notes: '',
      customFieldValues: answers,
    },
    ...settings,
  }
}

/** Parts that the link names but that could not be loaded stay empty, so that people notice it. */
export function getLastEmulator(
  reportType: ListingType,
  { lastReports, link }: ReportSources,
  systemId: string,
): EmulatorChoice | null {
  const emulator = lastReports[reportType]?.emulator
  if (!emulator || link.failed.includes('emulatorId')) return null
  return supportsSystem(emulator, systemId) ? emulator : null
}

function getSuggestedEmulator(reportType: ListingType, sources: ReportSources, game: GameChoice) {
  if (sources.link.failed.includes('emulatorId')) return null
  return getLastEmulator(reportType, sources, game.system.id) ?? sources.onlyEmulator
}

function getDevice({ lastReports, onlyDevice, link }: ReportSources) {
  if (link.failed.includes('deviceId')) return null
  const last = lastReports.handheld?.hardware
  return link.device ?? (last?.kind === 'handheld' ? last.device : onlyDevice)
}

function getPcStart(lastReports: LastReports, link: ReportLink) {
  const last = lastReports.pc?.hardware
  // Another part means another PC, whose memory and system the last report doesn't know.
  const isLastPc =
    last?.kind === 'pc' &&
    !link.failed.includes('cpuId') &&
    !link.failed.includes('gpuId') &&
    (!link.cpu || link.cpu.id === last.values.cpuId) &&
    (!link.gpu || link.gpu.id === last.values.gpuId)
  if (isLastPc) return { pcParts: last.parts, pcValues: last.values }

  return {
    pcParts: { cpu: link.cpu, gpu: link.gpu },
    pcValues: {
      ...DEFAULT_PC_HARDWARE,
      cpuId: link.cpu?.id ?? '',
      gpuId: link.gpu?.id ?? null,
    },
  }
}

function getSettingsStart(reportType: ListingType, lastReports: LastReports, link: ReportLink) {
  if (!link.settings?.imported) {
    return {
      answers: [],
      linkAnswers: [],
      importSummary: null,
      importError: link.settings?.importError ?? null,
    }
  }

  const { fields, imported } = link.settings
  const answers = getCustomFieldFormValues(fields, [
    ...getLastSettings(lastReports[reportType], link.emulator?.id, fields),
    ...imported.answers,
  ])
  return {
    answers,
    linkAnswers: imported.answers,
    importSummary: summarizeImport('the link', imported, fields, answers),
    importError: null,
  }
}
