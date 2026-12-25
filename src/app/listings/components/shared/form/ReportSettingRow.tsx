'use client'

import { X } from 'lucide-react'
import { useFormContext } from 'react-hook-form'
import {
  CustomFieldRenderer,
  type RenderedCustomField,
} from '@/app/listings/components/shared/CustomFieldRenderer'
import { Button } from '@/components/ui'
import { getAnswerName } from './report-errors'
import { type ReportResultValues } from './report-form.types'
import { type Setting } from './setting-groups'

interface Props {
  setting: Setting<RenderedCustomField>
  onReset: (() => void) | undefined
}

export function ReportSettingRow(props: Props) {
  const { control, formState } = useFormContext<ReportResultValues>()
  const { index, field } = props.setting

  return (
    <div className="flex items-end gap-2 py-3 sm:items-center">
      <div className="min-w-0 flex-1">
        <CustomFieldRenderer
          isRow
          fieldDef={field}
          fieldName={getAnswerName(index)}
          control={control}
          errorMessage={formState.errors.customFieldValues?.[index]?.value?.message}
        />
      </div>
      <span className="flex w-11 shrink-0">
        {props.onReset && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Set ${field.label} to its default value`}
            title="Set to the default value"
            onClick={props.onReset}
            className="size-11 text-soft"
          >
            <X aria-hidden />
          </Button>
        )}
      </span>
    </div>
  )
}
