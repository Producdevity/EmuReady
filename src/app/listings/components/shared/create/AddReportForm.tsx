'use client'

import { FormProvider, useController } from 'react-hook-form'
import { EmulatorField } from '@/app/listings/components/shared/fields/EmulatorField'
import { GameField } from '@/app/listings/components/shared/fields/GameField'
import { ReportDetailFields } from '@/app/listings/components/shared/form/ReportDetailFields'
import { ReportForm } from '@/app/listings/components/shared/form/ReportForm'
import {
  Button,
  Card,
  DialogPresence,
  LocalizedDate,
  SegmentedControl,
  Skeleton,
} from '@/components/ui'
import { VERSION_FIELD_NAMES } from '@/constants/customFields'
import { REPORT_KINDS } from '@/data/report-kinds'
import { cn } from '@/lib/utils'
import { type ListingType } from '@/schemas/common'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { ConfigImportButton } from './ConfigImportButton'
import { ConfigImportDialog } from './ConfigImportDialog'
import { DraftNotice } from './DraftNotice'
import { HandheldSection } from './HandheldSection'
import { PcSection } from './PcSection'
import { type ReportDraft } from './report-draft.schemas'
import { ReportSetup } from './ReportSetup'
import { type LastReports } from './useLastReports'
import { useReportCreate } from './useReportCreate'
import { type ReportLink } from './useReportLink'
import { useReportSetup } from './useReportSetup'

const KIND_OPTIONS = [
  { value: 'handheld', label: REPORT_KINDS.handheld.label },
  { value: 'pc', label: REPORT_KINDS.pc.label },
] as const

interface Props {
  reportType: ListingType
  userId: string
  isReviewed: boolean
  draft: ReportDraft | null
  drafts: Record<ListingType, ReportDraft | null>
  lastReports: LastReports
  link: ReportLink
  onStart: (draft: ReportDraft | null) => void
  onCreated: () => void
}

export function AddReportForm(props: Props) {
  const { reportType, draft } = props
  const report = useReportCreate({
    reportType,
    userId: props.userId,
    draft,
    lastReports: props.lastReports,
    link: props.link,
    onCreated: props.onCreated,
  })
  const { form, target, settings, draftSaving, device, pcParts } = report
  const { configImport } = settings
  const setup = useReportSetup(report)
  const game = useController({ control: form.control, name: 'gameId' })
  const emulator = useController({ control: form.control, name: 'emulatorId' })

  const hardwareName =
    reportType === 'handheld'
      ? device && brandedName(device)
      : pcParts.cpu && (pcParts.gpu?.name ?? graphicsLabel(null))

  function changeKind(kind: ListingType) {
    form.clearErrors()
    if (props.drafts[kind]) props.onStart(props.drafts[kind])
    else draftSaving.release()
    window.history.replaceState(null, '', `${REPORT_KINDS[kind].path}/new${window.location.search}`)
  }

  return (
    <FormProvider {...form}>
      <ReportForm
        title="Add report"
        subject={
          <>
            <SegmentedControl
              label="Kind of report"
              options={KIND_OPTIONS}
              value={reportType}
              onChange={changeKind}
              className="grid w-full"
            />
            <Card className="space-y-5">
              <GameField binding={game} game={target.game} onChange={target.selectGame} />
              {setup.summary ? (
                <ReportSetup {...setup.summary} onChange={setup.open} />
              ) : (
                <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
                  {reportType === 'handheld' ? (
                    <HandheldSection
                      device={device}
                      canFillIn={report.canFillIn('deviceId')}
                      onChange={report.chooseDevice}
                    />
                  ) : (
                    <PcSection
                      parts={pcParts}
                      onChange={report.setPcParts}
                      onChoose={report.choosePc}
                    />
                  )}
                  <EmulatorField
                    binding={emulator}
                    game={target.game}
                    emulator={target.emulator}
                    canFillIn={report.canFillIn('emulatorId')}
                    onChange={target.selectEmulator}
                  />
                  <ReportDetailFields names={VERSION_FIELD_NAMES} settings={settings.fields} />
                </div>
              )}
            </Card>
          </>
        }
        summary={{
          title: target.game?.title,
          cover: target.game && getGameImageUrl(target.game),
          parts: [hardwareName ?? undefined, target.emulator?.name],
        }}
        emulatorName={target.emulator?.name}
        settings={settings.fields}
        settingsOrigin={
          settings.filledInFrom && (
            <p>
              {configImport.hasImported
                ? 'The other settings are from your report of '
                : 'Filled in from your report of '}
              <LocalizedDate date={settings.filledInFrom} format="date" />.
            </p>
          )
        }
        settingsActions={
          <>
            {settings.fillInDefaults && (
              <Button variant="secondary" size="sm" onClick={settings.fillInDefaults}>
                Use default values
              </Button>
            )}
            {settings.fillInLast && (
              <Button variant="secondary" size="sm" onClick={settings.fillInLast}>
                Use my last settings
              </Button>
            )}
            <ConfigImportButton configImport={configImport} />
            {configImport.error && (
              <p role="alert" className="basis-full text-danger">
                {configImport.error}
              </p>
            )}
          </>
        }
        settingsFallback={settings.isLoading && <Skeleton className="h-72 rounded-card" />}
        isLocked={report.isSubmitting}
        onSubmit={report.onSubmit}
        onFocusCapture={report.onFocus}
        actions={
          <div className="space-y-3">
            <Button
              type="submit"
              size="lg"
              isFullWidth
              isLoading={report.isSubmitting}
              loadingText="Submitting"
            >
              Submit report
            </Button>
            <div className="text-sm text-soft max-desk:-my-2 max-desk:grid max-desk:min-h-10 max-desk:items-center desk:space-y-3">
              {props.isReviewed && (
                <p className={cn(draftSaving.status && 'max-desk:hidden')}>
                  A moderator checks the report first.
                </p>
              )}
              {draftSaving.status && (
                <DraftNotice
                  status={draftSaving.status}
                  savedAt={draft?.savedAt}
                  onDiscard={() => {
                    draftSaving.discard()
                    props.onStart(null)
                  }}
                />
              )}
            </div>
          </div>
        }
      />
      <DialogPresence>
        {configImport.summary && (
          <ConfigImportDialog summary={configImport.summary} onClose={configImport.closeSummary} />
        )}
      </DialogPresence>
    </FormProvider>
  )
}
