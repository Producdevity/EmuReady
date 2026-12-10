'use client'

import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Input, Select, TextArea } from '@/components/ui'
import { CustomFieldType } from '@orm'
import { type FieldFormValues } from './field-form'
import { FormField } from './FormField'

const noDefault = { value: '', label: 'No default' }

export function DefaultValueField() {
  const { control, register } = useFormContext<FieldFormValues>()
  const [type, options] = useWatch({ control, name: ['type', 'options'] })

  return (
    <Controller
      name="defaultValue"
      control={control}
      render={({ field, fieldState }) => {
        if (type === CustomFieldType.BOOLEAN || type === CustomFieldType.SELECT) {
          const choices =
            type === CustomFieldType.BOOLEAN
              ? [
                  { value: 'true', label: 'Yes' },
                  { value: 'false', label: 'No' },
                ]
              : options.filter((option) => option.value && option.label)
          return (
            <FormField label="Default Value (Optional)" error={fieldState.error?.message}>
              {(props) => (
                <Select
                  {...props}
                  label="Default Value (Optional)"
                  hideLabel
                  options={[noDefault, ...choices]}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            </FormField>
          )
        }

        return (
          <FormField label="Default Value (Optional)" error={fieldState.error?.message}>
            {(props) =>
              type === CustomFieldType.TEXTAREA ? (
                <TextArea {...props} {...register('defaultValue')} rows={3} />
              ) : (
                <Input
                  {...props}
                  {...register('defaultValue')}
                  {...(type === CustomFieldType.RANGE
                    ? { type: 'number', step: 'any' }
                    : { type: type === CustomFieldType.URL ? 'url' : 'text' })}
                />
              )
            }
          </FormField>
        )
      }}
    />
  )
}
