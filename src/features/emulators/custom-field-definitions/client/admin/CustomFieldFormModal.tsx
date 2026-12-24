'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, FormProvider, useForm, useWatch } from 'react-hook-form'
import { toSnakeCase } from 'remeda'
import { Button, Checkbox, Input, Modal, Select } from '@/components/ui'
import {
  type CustomFieldInput,
  type CustomFieldOutput,
} from '@/features/emulators/custom-field-definitions/shared/definition.schemas'
import { supportsPlaceholder } from '@/features/emulators/shared/custom-field-attributes.schemas'
import { CUSTOM_FIELD_TYPE_OPTIONS } from '@/features/emulators/shared/custom-field-types'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { CustomFieldType } from '@orm'
import { DefaultValueField } from './DefaultValueField'
import { FieldFormSchema, type FieldFormValues, toFieldFormValues } from './field-form'
import { FormField } from './FormField'
import { OptionsEditor } from './OptionsEditor'
import { RangeSettings } from './RangeSettings'

interface Props {
  emulatorId: string
  field: CustomFieldOutput | null
  categories: { id: string; name: string }[]
  onClose: () => void
}

function toInternalName(label: string) {
  return toSnakeCase(label)
    .normalize('NFD')
    .replace(/[^a-z0-9_]+/g, '')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '')
}

export function CustomFieldFormModal(props: Props) {
  const utils = api.useUtils()
  const form = useForm<FieldFormValues, unknown, CustomFieldInput>({
    resolver: zodResolver(FieldFormSchema),
    defaultValues: toFieldFormValues(props.field),
  })
  const { control, register } = form
  const { dirtyFields, errors, isSubmitted } = form.formState
  const type = useWatch({ control, name: 'type' })

  const createMutation = api.customFieldDefinitions.create.useMutation({ onSuccess: handleSaved })
  const updateMutation = api.customFieldDefinitions.update.useMutation({ onSuccess: handleSaved })
  const isPending = createMutation.isPending || updateMutation.isPending
  const error = createMutation.error ?? updateMutation.error

  function clearServerError() {
    if (!error) return
    createMutation.reset()
    updateMutation.reset()
  }

  function handleSaved() {
    void utils.customFieldDefinitions.getByEmulator.invalidate({ emulatorId: props.emulatorId })
    toast.success(props.field ? 'Custom field updated' : 'Custom field created')
    props.onClose()
  }

  function handleValidSubmit(input: CustomFieldInput) {
    if (props.field) updateMutation.mutate({ id: props.field.id, ...input })
    else createMutation.mutate({ emulatorId: props.emulatorId, ...input })
  }

  function handleLabelChange(label: string) {
    if (props.field || dirtyFields.name) return
    form.setValue('name', toInternalName(label), { shouldValidate: isSubmitted })
  }

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={props.field ? 'Edit Custom Field' : 'Create Custom Field'}
      size="2xl"
      isBusy={isPending}
      closeOnBackdropClick={false}
      closeOnEscape={false}
    >
      <FormProvider {...form}>
        <form
          noValidate
          onChange={clearServerError}
          onSubmit={form.handleSubmit(handleValidSubmit)}
        >
          <fieldset disabled={isPending} className="min-w-0 space-y-5">
            <FormField label="Label" error={errors.label?.message}>
              {(control) => (
                <Input
                  {...control}
                  {...register('label', {
                    onChange: (event) => handleLabelChange(event.target.value),
                  })}
                  placeholder="e.g., Driver Version"
                />
              )}
            </FormField>

            <FormField
              label="Internal Name"
              hint="Lowercase letters, numbers and underscores."
              error={errors.name?.message}
            >
              {(control) => (
                <Input {...control} {...register('name')} placeholder="e.g., driver_version" />
              )}
            </FormField>

            <div className="grid gap-5 sm:grid-cols-2">
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Type"
                    options={CUSTOM_FIELD_TYPE_OPTIONS}
                    value={field.value}
                    onChange={(value) => {
                      field.onChange(value)
                      form.setValue('defaultValue', '')
                    }}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Controller
                name="categoryId"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Category"
                    options={[
                      { value: '', label: 'Uncategorized' },
                      ...props.categories.map((category) => ({
                        value: category.id,
                        label: category.name,
                      })),
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </div>

            {type === CustomFieldType.SELECT && <OptionsEditor />}
            {type === CustomFieldType.RANGE && <RangeSettings />}

            {supportsPlaceholder(type) && (
              <FormField label="Placeholder (Optional)" error={errors.placeholder?.message}>
                {(control) => (
                  <Input
                    {...control}
                    {...register('placeholder')}
                    placeholder="e.g., Enter the driver version"
                  />
                )}
              </FormField>
            )}

            <DefaultValueField key={type} />

            <Checkbox {...register('isRequired')} label="People must fill in this field" />

            {error && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {error.message}
              </p>
            )}

            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={props.onClose}>
                Cancel
              </Button>
              <Button type="submit" isLoading={isPending}>
                {props.field ? 'Save Changes' : 'Create Field'}
              </Button>
            </div>
          </fieldset>
        </form>
      </FormProvider>
    </Modal>
  )
}
