'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useController, useForm, useWatch } from 'react-hook-form'
import { type z } from 'zod'
import {
  AdminAutocompleteField,
  AdminCustomFieldsSection,
  AdminNotesField,
  AdminReportEditLayout,
  AdminStatusField,
  keepAuthorAnswers,
} from '@/app/admin/components/report-edit'
import { FormValidationSummary } from '@/app/listings/components/shared'
import { reportFormResolver } from '@/app/listings/components/shared/reportFormResolver'
import { PerformanceSelector } from '@/app/listings/components/shared/selectors/PerformanceSelector'
import { useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import { REPORT_KINDS } from '@/data/report-kinds'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toGameOption, useGameOptions } from '@/features/games/client/hooks/useGameOptions'
import { toCpuOption, useCpuOptions } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { toGpuOption, useGpuOptions } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { UpdatePcReportAdminSchema } from '@/features/reports/approval/shared/report-admin-edit.schemas'
import { PcMemoryFieldSchema } from '@/features/reports/shared/report-input.schemas'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

const LIST_HREF = '/admin/pc-listings'
const FIELD_LABELS: Record<string, string> = {
  gameId: 'Game',
  cpuId: 'CPU',
  gpuId: 'GPU',
  emulatorId: 'Emulator',
  performanceId: 'Performance scale',
  memorySize: 'RAM',
  os: 'Operating System',
  osVersion: 'OS Version',
  status: 'Status',
  notes: 'Notes',
}

const FormSchema = UpdatePcReportAdminSchema.extend({
  memorySize: PcMemoryFieldSchema,
})

type Values = z.input<typeof FormSchema>

interface Props {
  pcListing: RouterOutput['pcListings']['getForEdit']
}

function PcListingEditForm(props: Props) {
  const router = useRouter()
  const utils = api.useUtils()
  const performanceScalesQuery = api.performanceScales.get.useQuery()
  const gameOptions = useGameOptions()
  const cpuOptions = useCpuOptions()
  const gpuOptions = useGpuOptions()
  const emulatorOptions = useEmulatorOptions()

  const updateMutation = api.pcListings.updateAdmin.useMutation({
    onSuccess: async () => {
      toast.success(`${REPORT_KINDS.pc.label} updated`)
      await Promise.all([
        utils.pcListings.getAll.invalidate(),
        utils.pcListings.getForEdit.invalidate({ id: props.pcListing.id }),
      ])
      router.push(LIST_HREF)
    },
    onError: (error) => {
      logger.error('Failed to update PC report:', error)
      toast.error(`Failed to update the ${REPORT_KINDS.pc.label}: ${getErrorMessage(error)}`)
    },
  })

  const form = useForm<Values, unknown, z.output<typeof FormSchema>>({
    resolver: reportFormResolver(FormSchema),
    defaultValues: {
      id: props.pcListing.id,
      gameId: props.pcListing.gameId,
      cpuId: props.pcListing.cpuId,
      gpuId: props.pcListing.gpuId,
      emulatorId: props.pcListing.emulatorId,
      performanceId: props.pcListing.performanceId,
      memorySize: props.pcListing.memorySize,
      os: props.pcListing.os,
      osVersion: props.pcListing.osVersion,
      notes: props.pcListing.notes ?? '',
      status: props.pcListing.status,
      customFieldValues: props.pcListing.customFieldValues.map((answer) => ({
        customFieldDefinitionId: answer.customFieldDefinition.id,
        value: answer.value,
      })),
    },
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
  const { fields: customFields } = useEmulatorCustomFields(emulatorId)
  const answers = useWatch({ control: form.control, name: 'customFieldValues' })
  const { getValues, setValue } = form

  useEffect(() => {
    if (customFields.length === 0) return
    setValue('customFieldValues', keepAuthorAnswers(customFields, getValues('customFieldValues')))
  }, [customFields, getValues, setValue])

  return (
    <AdminReportEditLayout
      report={props.pcListing}
      cancelHref={LIST_HREF}
      isSubmitting={updateMutation.isPending}
      isDirty={form.formState.isDirty}
      onSubmit={form.handleSubmit((values) =>
        updateMutation.mutate({ ...values, id: props.pcListing.id }),
      )}
    >
      <AdminAutocompleteField
        label="Game"
        binding={game}
        options={gameOptions}
        selectedOption={toGameOption(props.pcListing.game)}
        placeholder="Search for a game..."
        required
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <AdminAutocompleteField
          label="CPU"
          binding={cpu}
          options={cpuOptions}
          selectedOption={toCpuOption(props.pcListing.cpu)}
          placeholder="Search for a CPU..."
          required
        />
        <AdminAutocompleteField
          label="GPU (optional for integrated graphics)"
          binding={gpu}
          options={gpuOptions}
          selectedOption={props.pcListing.gpu ? toGpuOption(props.pcListing.gpu) : null}
          placeholder="Search for a GPU..."
        />
        <AdminAutocompleteField
          label="Emulator"
          binding={emulator}
          options={emulatorOptions}
          selectedOption={{ id: props.pcListing.emulator.id, name: props.pcListing.emulator.name }}
          placeholder="Search for an emulator..."
          required
        />
        <PcSystemFields idPrefix="admin-pc" memorySize={memorySize} os={os} osVersion={osVersion} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <PerformanceSelector
          control={form.control}
          name="performanceId"
          performanceScalesData={performanceScalesQuery.data}
          errorMessage={form.formState.errors.performanceId?.message}
        />
        <AdminStatusField binding={status} />
      </div>

      <AdminNotesField binding={notes} />

      <AdminCustomFieldsSection
        fields={customFields}
        answers={answers}
        control={form.control}
        answerName={(index) => `customFieldValues.${index}.value` as const}
        answerError={(index) => form.formState.errors.customFieldValues?.[index]?.value?.message}
      />

      <FormValidationSummary
        errors={form.formState.errors}
        customFieldDefinitions={customFields}
        fieldLabels={FIELD_LABELS}
      />
    </AdminReportEditLayout>
  )
}

export default PcListingEditForm
