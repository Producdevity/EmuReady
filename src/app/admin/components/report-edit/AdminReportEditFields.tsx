'use client'

import Link from 'next/link'
import { type SubmitEventHandler, type ReactNode } from 'react'
import { type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { CustomFieldRenderer } from '@/app/listings/components/shared'
import { type FieldBinding } from '@/app/listings/components/shared/field-binding'
import { type useEmulatorCustomFields } from '@/app/listings/hooks/useEmulatorCustomFields'
import {
  ApprovalStatusBadge,
  Autocomplete,
  Button,
  LocalizedDate,
  Select,
  type SelectChoice,
  TextArea,
} from '@/components/ui'
import { type OptionSource, type SelectOption } from '@/components/ui/form/combobox/types'
import { getCustomFieldFormValues, hasAnswerPerField } from '@/utils/custom-fields'
import { ApprovalStatus } from '@orm'

const STATUS_OPTIONS: SelectChoice<ApprovalStatus>[] = [
  { value: ApprovalStatus.PENDING, label: 'Pending' },
  { value: ApprovalStatus.APPROVED, label: 'Approved' },
  { value: ApprovalStatus.REJECTED, label: 'Rejected' },
]

const ERROR_CLASS = 'mt-1 text-sm text-red-600 dark:text-red-400'

interface LayoutProps {
  report: {
    id: string
    status: ApprovalStatus
    createdAt: Date
    author: { name: string | null } | null
  }
  cancelHref: string
  isSubmitting: boolean
  isDirty: boolean
  onSubmit: SubmitEventHandler<HTMLFormElement>
  children: ReactNode
}

export function AdminReportEditLayout(props: LayoutProps) {
  return (
    <div className="max-w-4xl">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Compatibility Report Details
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">ID: {props.report.id}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Author: {props.report.author?.name ?? 'Unknown'}
              </p>
            </div>
            <div className="text-right">
              <ApprovalStatusBadge status={props.report.status} />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Created: <LocalizedDate date={props.report.createdAt} format="date" />
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={props.onSubmit} className="space-y-6">
          {props.children}

          <div className="flex justify-end gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
            <Button variant="outline" asChild disabled={props.isSubmitting}>
              <Link href={props.cancelHref}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              isLoading={props.isSubmitting}
              disabled={props.isSubmitting || !props.isDirty}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface AutocompleteFieldProps {
  label: string
  binding: FieldBinding<string | null | undefined>
  options: OptionSource<SelectOption>
  selectedOption: SelectOption | null
  placeholder: string
  required?: boolean
}

export function AdminAutocompleteField(props: AutocompleteFieldProps) {
  const error = props.binding.fieldState.error?.message
  const errorId = `${props.binding.field.name}-error`
  return (
    <div>
      <Autocomplete
        label={props.label}
        value={props.binding.field.value}
        onChange={(value) => props.binding.field.onChange(value ?? (props.required ? '' : null))}
        onBlur={props.binding.field.onBlur}
        ref={props.binding.field.ref}
        options={props.options}
        selectedOption={props.selectedOption}
        placeholder={props.placeholder}
        searchPlaceholder={props.placeholder}
        aria-required={props.required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className={ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  )
}

interface StatusFieldProps {
  binding: FieldBinding<ApprovalStatus>
}

export function AdminStatusField(props: StatusFieldProps) {
  const error = props.binding.fieldState.error?.message
  return (
    <div>
      <Select
        label="Status"
        options={STATUS_OPTIONS}
        value={props.binding.field.value}
        onChange={props.binding.field.onChange}
        onBlur={props.binding.field.onBlur}
        aria-invalid={error ? true : undefined}
      />
      {error && <p className={ERROR_CLASS}>{error}</p>}
    </div>
  )
}

interface NotesFieldProps {
  binding: FieldBinding<string | null | undefined>
}

export function AdminNotesField(props: NotesFieldProps) {
  const error = props.binding.fieldState.error?.message
  return (
    <div>
      <label
        htmlFor="notes"
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
      >
        Notes
      </label>
      <TextArea
        id="notes"
        {...props.binding.field}
        value={props.binding.field.value ?? ''}
        rows={4}
        placeholder="Additional notes about this report..."
        aria-invalid={error ? true : undefined}
      />
      {error && <p className={ERROR_CLASS}>{error}</p>}
    </div>
  )
}

interface CustomFieldsSectionProps<TFieldValues extends FieldValues> {
  fields: ReturnType<typeof useEmulatorCustomFields>['fields']
  answers: Parameters<typeof hasAnswerPerField>[1]
  control: Control<TFieldValues>
  answerName: (index: number) => FieldPath<TFieldValues>
  answerError: (index: number) => string | undefined
}

export function AdminCustomFieldsSection<TFieldValues extends FieldValues>(
  props: CustomFieldsSectionProps<TFieldValues>,
) {
  if (props.fields.length === 0 || !hasAnswerPerField(props.fields, props.answers)) return null
  return (
    <div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        Custom Fields for Selected Emulator
      </h3>
      <div className="space-y-4">
        {props.fields.map((field, index) => (
          <CustomFieldRenderer
            key={field.id}
            fieldDef={field}
            fieldName={props.answerName(index)}
            control={props.control}
            errorMessage={props.answerError(index)}
          />
        ))}
      </div>
    </div>
  )
}

/** Saving a moderator's correction must not answer a setting on behalf of the report's author. */
export function keepAuthorAnswers(
  fields: ReturnType<typeof useEmulatorCustomFields>['fields'],
  answers: Parameters<typeof getCustomFieldFormValues>[1],
) {
  return getCustomFieldFormValues(
    fields.map((field) => ({ id: field.id, isRequired: false })),
    answers,
  )
}
