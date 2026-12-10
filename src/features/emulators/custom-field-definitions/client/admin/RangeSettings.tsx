'use client'

import { useFormContext, useFormState } from 'react-hook-form'
import { Input } from '@/components/ui'
import { type FieldFormValues } from './field-form'
import { FormField } from './FormField'

export function RangeSettings() {
  const { control, register } = useFormContext<FieldFormValues>()
  const { errors } = useFormState({ control })

  return (
    <fieldset className="min-w-0 rounded-xl border border-gray-200 p-4 dark:border-gray-700">
      <legend className="px-1 text-sm font-medium">Range</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Minimum" error={errors.rangeMin?.message}>
          {(props) => <Input {...props} {...register('rangeMin')} type="number" step="any" />}
        </FormField>
        <FormField label="Maximum" error={errors.rangeMax?.message}>
          {(props) => <Input {...props} {...register('rangeMax')} type="number" step="any" />}
        </FormField>
        <FormField label="Unit (Optional)" error={errors.rangeUnit?.message}>
          {(props) => <Input {...props} {...register('rangeUnit')} placeholder="e.g., %, GB, x" />}
        </FormField>
        <FormField label="Decimal Places" error={errors.rangeDecimals?.message}>
          {(props) => (
            <Input {...props} {...register('rangeDecimals')} type="number" min={0} max={5} />
          )}
        </FormField>
      </div>
    </fieldset>
  )
}
