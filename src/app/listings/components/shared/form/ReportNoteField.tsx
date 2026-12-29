'use client'

import { Type } from 'lucide-react'
import { useState } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import { type RenderedCustomField } from '@/app/listings/components/shared/CustomFieldRenderer'
import { Button, Card, Section } from '@/components/ui'
import { RESULT_FIELD_NAMES } from '@/constants/customFields'
import { MarkdownEditor } from '@/lib/dynamic-imports'
import { type ReportResultValues } from './report-form.types'
import { ReportDetailFields } from './ReportDetailFields'

interface Props {
  isBadResult: boolean
  settings: readonly RenderedCustomField[]
}

export function ReportNoteField(props: Props) {
  const { control } = useFormContext<ReportResultValues>()
  const { field, fieldState } = useController({ control, name: 'notes' })
  const [isFormatting, setIsFormatting] = useState(false)

  return (
    <Section
      title="Note"
      actions={
        <Button
          variant="ghost"
          size="sm"
          icon={Type}
          aria-pressed={isFormatting}
          onClick={() => setIsFormatting(!isFormatting)}
        >
          Format
        </Button>
      }
    >
      <Card>
        <MarkdownEditor
          {...field}
          id="notes"
          aria-label="Note"
          value={field.value ?? ''}
          placeholder={
            props.isBadResult
              ? 'What goes wrong, and where in the game'
              : 'Frame rate, problems, how long you played'
          }
          rows={4}
          maxLength={5000}
          isGrowing
          isToolbarHidden={!isFormatting}
          error={fieldState.error?.message}
        />
        <div className="mt-3 grid grid-cols-1 items-start gap-5 empty:hidden sm:grid-cols-2">
          <ReportDetailFields names={RESULT_FIELD_NAMES} settings={props.settings} />
        </div>
      </Card>
    </Section>
  )
}
