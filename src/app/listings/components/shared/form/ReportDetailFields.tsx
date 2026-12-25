'use client'

import { useFormContext } from 'react-hook-form'
import {
  CustomFieldRenderer,
  type RenderedCustomField,
} from '@/app/listings/components/shared/CustomFieldRenderer'
import { getAnswerName } from './report-errors'
import { type ReportResultValues } from './report-form.types'
import { findDetailSettings } from './setting-groups'

interface Props {
  names: readonly string[]
  settings: readonly RenderedCustomField[]
}

/** The fields of the emulator that describe the report, such as its version. */
export function ReportDetailFields(props: Props) {
  const { control, formState } = useFormContext<ReportResultValues>()

  return findDetailSettings(props.settings, props.names).map(({ index, field }) => (
    <CustomFieldRenderer
      key={field.id}
      fieldDef={field}
      fieldName={getAnswerName(index)}
      control={control}
      errorMessage={formState.errors.customFieldValues?.[index]?.value?.message}
    />
  ))
}
