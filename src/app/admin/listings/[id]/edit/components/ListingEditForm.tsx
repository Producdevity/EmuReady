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
import { REPORT_KINDS } from '@/data/report-kinds'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { toGameOption, useGameOptions } from '@/features/games/client/hooks/useGameOptions'
import {
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { UpdateHandheldReportAdminSchema } from '@/features/reports/approval/shared/report-admin-edit.schemas'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'

const LIST_HREF = '/admin/listings'
const FIELD_LABELS: Record<string, string> = {
  gameId: 'Game',
  deviceId: 'Device',
  emulatorId: 'Emulator',
  performanceId: 'Performance scale',
  status: 'Status',
  notes: 'Notes',
}

type Values = z.infer<typeof UpdateHandheldReportAdminSchema>

interface Props {
  listing: RouterOutput['listings']['getForEdit']
}

function ListingEditForm(props: Props) {
  const router = useRouter()
  const utils = api.useUtils()
  const performanceScalesQuery = api.performanceScales.get.useQuery()
  const gameOptions = useGameOptions()
  const deviceOptions = useDeviceOptions()
  const emulatorOptions = useEmulatorOptions()

  const updateMutation = api.listings.updateAdmin.useMutation({
    onSuccess: async () => {
      toast.success(`${REPORT_KINDS.handheld.label} updated`)
      await Promise.all([
        utils.listings.getAll.invalidate(),
        utils.listings.getForEdit.invalidate({ id: props.listing.id }),
      ])
      router.push(LIST_HREF)
    },
    onError: (error) => {
      logger.error('Failed to update handheld report:', error)
      toast.error(`Failed to update the ${REPORT_KINDS.handheld.label}: ${getErrorMessage(error)}`)
    },
  })

  const form = useForm<Values>({
    resolver: reportFormResolver(UpdateHandheldReportAdminSchema),
    defaultValues: {
      id: props.listing.id,
      gameId: props.listing.gameId,
      deviceId: props.listing.deviceId,
      emulatorId: props.listing.emulatorId,
      performanceId: props.listing.performanceId,
      notes: props.listing.notes ?? '',
      status: props.listing.status,
      customFieldValues: props.listing.customFieldValues.map((answer) => ({
        customFieldDefinitionId: answer.customFieldDefinition.id,
        value: answer.value,
      })),
    },
  })
  const game = useController({ control: form.control, name: 'gameId' })
  const device = useController({ control: form.control, name: 'deviceId' })
  const emulator = useController({ control: form.control, name: 'emulatorId' })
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
      report={props.listing}
      cancelHref={LIST_HREF}
      isSubmitting={updateMutation.isPending}
      isDirty={form.formState.isDirty}
      onSubmit={form.handleSubmit((values) =>
        updateMutation.mutate({ ...values, id: props.listing.id }),
      )}
    >
      <AdminAutocompleteField
        label="Game"
        binding={game}
        options={gameOptions}
        selectedOption={toGameOption(props.listing.game)}
        placeholder="Search for a game..."
        required
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <AdminAutocompleteField
          label="Device"
          binding={device}
          options={deviceOptions}
          selectedOption={toDeviceOption(props.listing.device)}
          placeholder="Search for a device..."
          required
        />
        <AdminAutocompleteField
          label="Emulator"
          binding={emulator}
          options={emulatorOptions}
          selectedOption={{ id: props.listing.emulator.id, name: props.listing.emulator.name }}
          placeholder="Search for an emulator..."
          required
        />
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

export default ListingEditForm
