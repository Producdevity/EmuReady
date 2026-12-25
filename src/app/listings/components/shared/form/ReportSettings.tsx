'use client'

import { ChevronDown } from 'lucide-react'
import { type ReactNode } from 'react'
import { useFormContext } from 'react-hook-form'
import {
  CustomFieldRenderer,
  type RenderedCustomField,
} from '@/app/listings/components/shared/CustomFieldRenderer'
import { Card } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'
import { getAnswerName } from './report-errors'
import { type ReportResultValues } from './report-form.types'
import { countChangedSettings, type GroupedSettings, type SettingAnswers } from './setting-groups'

interface Props extends GroupedSettings<RenderedCustomField> {
  title: string
  answers: SettingAnswers
  actions?: ReactNode
}

const GRID_CLASS_NAME = 'grid gap-x-5 gap-y-5 sm:grid-cols-2'

export function ReportSettings(props: Props) {
  const { control, formState } = useFormContext<ReportResultValues>()

  function renderSettings(settings: Props['shown']) {
    return settings.map(({ index, field }) => (
      <CustomFieldRenderer
        key={field.id}
        fieldDef={field}
        fieldName={getAnswerName(index)}
        control={control}
        errorMessage={formState.errors.customFieldValues?.[index]?.value?.message}
      />
    ))
  }

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-section">{props.title}</h2>
        {props.actions}
      </div>
      <div className={GRID_CLASS_NAME}>{renderSettings(props.shown)}</div>
      {props.groups.length > 0 && (
        <div className="mt-4 -mb-2 divide-y divide-line">
          {props.groups.map((group) => {
            const changed = countChangedSettings(group.settings, props.answers)

            return (
              <details key={group.id} className="group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-2.5 hover:text-accent [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{group.name}</span>
                    <span className="block text-sm text-soft">
                      {`${formatCountLabel('setting', group.settings.length)}, ${changed} changed`}
                    </span>
                  </span>
                  <ChevronDown
                    aria-hidden
                    className="size-5 shrink-0 transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className={`${GRID_CLASS_NAME} pt-1 pb-5`}>
                  {renderSettings(group.settings)}
                </div>
              </details>
            )
          })}
        </div>
      )}
    </Card>
  )
}
