import { useState } from 'react'
import { type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { CustomFieldRenderer } from '@/app/listings/components/shared/CustomFieldRenderer'
import { type useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import { Button, Card } from '@/components/ui'
import { hasAnswerPerField, isCustomFieldValueEmpty } from '@/utils/custom-fields'

const SHORT_LIST_LENGTH = 8

interface Props<TFieldValues extends FieldValues> {
  settings: ReturnType<typeof useEmulatorCustomFields>
  answers: Parameters<typeof hasAnswerPerField>[1]
  control: Control<TFieldValues>
  answerName: (index: number) => FieldPath<TFieldValues>
  answerError: (index: number) => string | undefined
}

export function AdminSettingsFields<TFieldValues extends FieldValues>(props: Props<TFieldValues>) {
  const { fields, emulatorName } = props.settings
  const [openedFor, setOpenedFor] = useState<string | null>(null)
  if (fields.length === 0 || !hasAnswerPerField(fields, props.answers)) return null

  const emulatorKey = fields[0].id
  const isOpen = openedFor === emulatorKey || fields.length <= SHORT_LIST_LENGTH
  const isAlwaysShown = (index: number) =>
    index < SHORT_LIST_LENGTH ||
    !isCustomFieldValueEmpty(props.answers?.[index].value) ||
    Boolean(props.answerError(index))
  const shown = fields.map((_, index) => index).filter((index) => isOpen || isAlwaysShown(index))

  return (
    <Card>
      <h2 className="mb-4 text-section">{`${emulatorName ?? 'Emulator'} settings`}</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {shown.map((index) => (
          <CustomFieldRenderer
            key={fields[index].id}
            fieldDef={fields[index]}
            fieldName={props.answerName(index)}
            control={props.control}
            errorMessage={props.answerError(index)}
          />
        ))}
      </div>
      {shown.length < fields.length && (
        <Button variant="link" className="mt-4" onClick={() => setOpenedFor(emulatorKey)}>
          {`Show all ${fields.length}`}
        </Button>
      )}
    </Card>
  )
}
