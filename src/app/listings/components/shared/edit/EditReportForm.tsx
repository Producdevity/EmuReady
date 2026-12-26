'use client'

import Link from 'next/link'
import { type ReactNode, type SubmitEventHandler, useMemo } from 'react'
import { type RenderedCustomField } from '@/app/listings/components/shared/CustomFieldRenderer'
import { ReportDetailFields } from '@/app/listings/components/shared/form/ReportDetailFields'
import { ReportForm } from '@/app/listings/components/shared/form/ReportForm'
import { Button, Card, Cover } from '@/components/ui'
import { VERSION_FIELD_NAMES } from '@/constants/customFields'
import { reportHref } from '@/data/report-kinds'
import { ReportEditNotice } from '@/features/reports/edit/client/ReportEditNotice'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { type ListingType } from '@/schemas/common'
import { parseCustomFieldOptions } from '@/utils/custom-fields'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

interface Props {
  reportType: ListingType
  report: {
    id: string
    game: { title: string }
    emulator: {
      name: string
      customFieldDefinitions: readonly (RenderedCustomField & { options?: unknown })[]
    }
  }
  /** Has the cover, which the edit form does not load. */
  game: Parameters<typeof getGameImageUrl>[0] | undefined
  /** The hardware that stays as it is. */
  hardware: readonly string[]
  hardwareFields?: ReactNode
  access: ReportEditAccess
  isSaving: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
}

export function EditReportForm(props: Props) {
  const { report } = props
  const cover = props.game && getGameImageUrl(props.game)
  const parts = [...props.hardware, report.emulator.name]
  const { customFieldDefinitions } = report.emulator
  const settings = useMemo(
    () =>
      customFieldDefinitions.map((field) => ({
        ...field,
        parsedOptions: parseCustomFieldOptions(field),
      })),
    [customFieldDefinitions],
  )

  return (
    <ReportForm
      title="Edit report"
      notice={<ReportEditNotice access={props.access} />}
      subject={
        <Card className="space-y-4">
          <div className="flex items-center gap-4.5">
            <Cover title={report.game.title} src={cover} size="md" />
            <div className="min-w-0">
              <h2 className="text-section wrap-anywhere">{report.game.title}</h2>
              <p className="text-soft">{parts.join(', ')}</p>
            </div>
          </div>
          <p className="text-soft">
            To change the game, the hardware or the emulator, add a new report.
          </p>
          <div className="grid grid-cols-1 items-start gap-5 empty:hidden sm:grid-cols-2">
            {props.hardwareFields}
            <ReportDetailFields names={VERSION_FIELD_NAMES} settings={settings} />
          </div>
        </Card>
      }
      summary={{ title: report.game.title, cover, parts }}
      emulatorName={report.emulator.name}
      settings={settings}
      isLocked={props.isSaving}
      onSubmit={props.onSubmit}
      actions={
        <div className="space-y-3">
          <Button
            type="submit"
            size="lg"
            isFullWidth
            isLoading={props.isSaving}
            disabled={!props.access.canEdit}
          >
            Save changes
          </Button>
          <Button asChild variant="secondary" isFullWidth>
            <Link href={reportHref(props.reportType, report.id)}>Cancel</Link>
          </Button>
        </div>
      }
    />
  )
}
