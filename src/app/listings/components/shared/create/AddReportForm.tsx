'use client'

import { useState } from 'react'
import { FormProvider, useController } from 'react-hook-form'
import { EmulatorField } from '@/app/listings/components/shared/fields/EmulatorField'
import { GameField } from '@/app/listings/components/shared/fields/GameField'
import { type PcParts } from '@/app/listings/components/shared/fields/PcHardwareFields'
import { ReportForm } from '@/app/listings/components/shared/form/ReportForm'
import { Button, Card, SegmentedControl, Skeleton } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { type ListingType } from '@/schemas/common'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { ConfigImportButton } from './ConfigImportButton'
import { ConfigImportDialog } from './ConfigImportDialog'
import { HandheldSection } from './HandheldSection'
import { PcSection } from './PcSection'
import { useReportCreate } from './useReportCreate'

const KIND_OPTIONS = [
  { value: 'handheld', label: REPORT_KINDS.handheld.label },
  { value: 'pc', label: REPORT_KINDS.pc.label },
] as const

interface Props {
  reportType: ListingType
  userId: string
}

export function AddReportForm(props: Props) {
  const { reportType } = props
  const { form, target, settings, onFocus, onSubmit } = useReportCreate(props)
  const { configImport } = settings
  const [device, setDevice] = useState<DeviceChoice | null>(null)
  const [pcParts, setPcParts] = useState<PcParts>({ cpu: null, gpu: null })
  const game = useController({ control: form.control, name: 'gameId' })
  const emulator = useController({ control: form.control, name: 'emulatorId' })

  function changeKind(kind: ListingType) {
    form.clearErrors()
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
            <Card className="grid items-start gap-5 sm:grid-cols-2">
              <GameField binding={game} game={target.game} onChange={target.selectGame} />
              <EmulatorField
                binding={emulator}
                game={target.game}
                emulator={target.emulator}
                onChange={target.selectEmulator}
              />
              {reportType === 'handheld' ? (
                <HandheldSection device={device} onChange={setDevice} />
              ) : (
                <PcSection parts={pcParts} onChange={setPcParts} />
              )}
            </Card>
          </>
        }
        subjectRows={[
          { label: 'Game', value: target.game?.title },
          reportType === 'handheld'
            ? { label: 'Device', value: device ? brandedName(device) : undefined }
            : { label: 'Graphics card', value: pcParts.gpu?.name ?? graphicsLabel(null) },
          { label: 'Emulator', value: target.emulator?.name },
        ]}
        emulatorName={target.emulator?.name}
        settings={settings.fields}
        settingsActions={
          <div className="flex flex-wrap gap-3">
            {settings.fillInLastSettings && (
              <Button variant="secondary" size="sm" onClick={settings.fillInLastSettings}>
                Use my last settings
              </Button>
            )}
            <ConfigImportButton configImport={configImport} />
            {configImport.error && (
              <p role="alert" className="basis-full text-danger">
                {configImport.error}
              </p>
            )}
          </div>
        }
        settingsFallback={settings.isLoading && <Skeleton className="h-72 rounded-card" />}
        isLocked={form.formState.isSubmitting}
        onSubmit={onSubmit}
        onFocusCapture={onFocus}
        actions={
          <>
            <Button type="submit" size="lg" isFullWidth isLoading={form.formState.isSubmitting}>
              Submit report
            </Button>
            <p className="mt-3 text-sm text-soft">
              Other users see the report after a moderator approves it.
            </p>
          </>
        }
      />
      {configImport.summary && (
        <ConfigImportDialog summary={configImport.summary} onClose={configImport.closeSummary} />
      )}
    </FormProvider>
  )
}
