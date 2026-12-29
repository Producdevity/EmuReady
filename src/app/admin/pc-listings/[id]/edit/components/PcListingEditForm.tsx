'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useController, useForm, useWatch } from 'react-hook-form'
import { type z } from 'zod'
import {
  AdminAutocompleteField,
  AdminNotesField,
  AdminReportEditLayout,
  AdminSettingsFields,
  AdminStatusField,
  countReportChanges,
  FormValidationSummary,
  keepAuthorAnswers,
} from '@/app/admin/components/report-edit'
import { RatingField } from '@/app/listings/components/shared/fields/RatingField'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toGameOption, useGameOptions } from '@/features/games/client/hooks/useGameOptions'
import { toCpuOption, useCpuOptions } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { toGpuOption, useGpuOptions } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { UpdatePcReportAdminSchema } from '@/features/reports/approval/shared/report-admin-edit.schemas'
import { PcMemoryFieldSchema } from '@/features/reports/shared/report-input.schemas'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { toEmulatorOption } from '@/utils/options'
import { runWithToast } from '@/utils/runWithToast'

const LIST_HREF = '/admin/pc-listings'
const FIELD_LABELS: Record<string, string> = {
  gameId: 'Game',
  cpuId: 'Processor',
  gpuId: 'Graphics card',
  emulatorId: 'Emulator',
  performanceId: 'Rating',
  memorySize: 'Memory',
  os: 'Operating system',
  osVersion: 'Version of the operating system',
  status: 'Status',
  notes: 'Note',
}

const FormSchema = UpdatePcReportAdminSchema.extend({
  memorySize: PcMemoryFieldSchema,
})

type Values = z.input<typeof FormSchema>

interface Props {
  pcListing: RouterOutput['pcListings']['getForEdit']
}

function PcListingEditForm(props: Props) {
  const { pcListing: report } = props
  const router = useRouter()
  const utils = api.useUtils()
  const refreshLists = useRefreshReportLists()
  const performanceScalesQuery = api.performanceScales.get.useQuery()
  const gameOptions = useGameOptions()
  const cpuOptions = useCpuOptions()
  const gpuOptions = useGpuOptions()
  const emulatorOptions = useEmulatorOptions()

  const updateMutation = api.pcListings.updateAdmin.useMutation()

  const stored: Values = {
    id: report.id,
    gameId: report.gameId,
    cpuId: report.cpuId,
    gpuId: report.gpuId,
    emulatorId: report.emulatorId,
    performanceId: report.performanceId,
    memorySize: report.memorySize,
    os: report.os,
    osVersion: report.osVersion,
    notes: report.notes ?? '',
    status: report.status,
    customFieldValues: report.customFieldValues.map((answer) => ({
      customFieldDefinitionId: answer.customFieldDefinition.id,
      value: answer.value,
    })),
  }
  const form = useForm<Values, unknown, z.output<typeof FormSchema>>({
    resolver: reportFormResolver(FormSchema),
    defaultValues: stored,
  })
  const game = useController({ control: form.control, name: 'gameId' })
  const cpu = useController({ control: form.control, name: 'cpuId' })
  const gpu = useController({ control: form.control, name: 'gpuId' })
  const emulator = useController({ control: form.control, name: 'emulatorId' })
  const memorySize = useController({ control: form.control, name: 'memorySize' })
  const os = useController({ control: form.control, name: 'os' })
  const osVersion = useController({ control: form.control, name: 'osVersion' })
  const status = useController({ control: form.control, name: 'status' })
  const notes = useController({ control: form.control, name: 'notes' })

  const emulatorId = useWatch({ control: form.control, name: 'emulatorId' })
  const settings = useEmulatorCustomFields(emulatorId)
  const customFields = settings.fields
  const values = useWatch({ control: form.control, compute: (current: Values) => current })
  const { getValues, setValue } = form

  useEffect(() => {
    if (customFields.length === 0) return
    setValue('customFieldValues', keepAuthorAnswers(customFields, getValues('customFieldValues')))
  }, [customFields, getValues, setValue])

  async function save(edited: Parameters<typeof updateMutation.mutateAsync>[0]) {
    const isSaved = await runWithToast(async () => {
      await updateMutation.mutateAsync(edited)
      return 'Report saved.'
    }, 'Failed to save the report')
    if (!isSaved) return
    await Promise.all([utils.pcListings.invalidate(), refreshLists()])
    router.push(LIST_HREF)
  }

  return (
    <AdminReportEditLayout
      changeCount={countReportChanges(stored, values)}
      isSaving={updateMutation.isPending}
      onSubmit={form.handleSubmit((edited) => save({ ...edited, id: report.id }))}
      onCancel={() => router.push(LIST_HREF)}
      facts={
        <>
          <AdminAutocompleteField
            label="Game"
            binding={game}
            options={gameOptions}
            selectedOption={toGameOption(report.game)}
            placeholder="Search games"
            required
          />

          <AdminAutocompleteField
            label="Processor"
            binding={cpu}
            options={cpuOptions}
            selectedOption={toCpuOption(report.cpu)}
            placeholder="Search processors"
            required
          />
          <AdminAutocompleteField
            label="Graphics card"
            binding={gpu}
            options={gpuOptions}
            selectedOption={report.gpu ? toGpuOption(report.gpu) : null}
            placeholder="Search graphics cards"
          />
          <AdminAutocompleteField
            label="Emulator"
            binding={emulator}
            options={emulatorOptions}
            selectedOption={toEmulatorOption(report.emulator)}
            placeholder="Search emulators"
            hint="Answers with the same setting are kept when you change it."
            required
          />
          <PcSystemFields memorySize={memorySize} os={os} osVersion={osVersion} />

          <AdminStatusField binding={status} />
        </>
      }
      rating={
        <RatingField
          control={form.control}
          name="performanceId"
          scales={performanceScalesQuery.data}
          errorMessage={form.formState.errors.performanceId?.message}
        />
      }
      note={<AdminNotesField binding={notes} />}
      settings={
        <AdminSettingsFields
          settings={settings}
          answers={values.customFieldValues}
          control={form.control}
          answerName={(index) => `customFieldValues.${index}.value` as const}
          answerError={(index) => form.formState.errors.customFieldValues?.[index]?.value?.message}
        />
      }
      errorSummary={
        <FormValidationSummary
          errors={form.formState.errors}
          customFieldDefinitions={customFields}
          fieldLabels={FIELD_LABELS}
        />
      }
    />
  )
}

export default PcListingEditForm
