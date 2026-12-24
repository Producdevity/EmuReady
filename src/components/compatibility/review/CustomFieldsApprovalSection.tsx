'use client'

import { useState } from 'react'
import {
  type CompatibilityCustomFieldValue,
  CompatibilityReportCustomFieldValue,
} from '@/components/compatibility/custom-fields'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'
import { formatCountLabel } from '@/utils/text'

function getCustomFieldReviewKey(fieldValue: CompatibilityCustomFieldValue, index: number): string {
  const uniqueId = fieldValue.id ?? fieldValue.customFieldDefinition.id
  if (uniqueId) return uniqueId

  const fallback =
    fieldValue.customFieldDefinition.name ??
    fieldValue.customFieldDefinition.label ??
    'custom-field'
  return `${fallback}-${index}`
}

interface Props {
  fieldValues: readonly CompatibilityCustomFieldValue[] | undefined
}

export function CustomFieldsApprovalSection(props: Props) {
  const [expanded, setExpanded] = useState(false)

  if (!props.fieldValues || props.fieldValues.length === 0) return null

  const nonEmpty = sortCustomFieldsByCategory(
    props.fieldValues.filter((fieldValue) => !isCustomFieldValueEmpty(fieldValue.value)),
  ).flatMap((group) => group.fields)

  const firstField = nonEmpty[0]
  const remainingFields = nonEmpty.slice(1)

  if (!firstField) return null

  return (
    <div>
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
        Emulator Settings
      </h3>
      <dl className="text-sm space-y-1">
        <div className="flex items-baseline gap-2">
          <dt className="text-gray-500 dark:text-gray-400 shrink-0">
            {firstField.customFieldDefinition.label}
          </dt>
          <dd className="text-gray-900 dark:text-white">
            <CompatibilityReportCustomFieldValue fieldValue={firstField} />
          </dd>
        </div>
        {remainingFields.length > 0 && !expanded && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="text-xs text-brand-500 hover:text-brand-600 dark:text-brand-400 dark:hover:text-brand-300"
          >
            {`Show ${formatCountLabel('more setting', remainingFields.length)}`}
          </button>
        )}
        {expanded &&
          remainingFields.map((fieldValue, index) => (
            <div
              key={getCustomFieldReviewKey(fieldValue, index)}
              className="flex items-baseline gap-2"
            >
              <dt className="text-gray-500 dark:text-gray-400 shrink-0">
                {fieldValue.customFieldDefinition.label}
              </dt>
              <dd className="text-gray-900 dark:text-white">
                <CompatibilityReportCustomFieldValue fieldValue={fieldValue} />
              </dd>
            </div>
          ))}
        {expanded && remainingFields.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="text-xs text-brand-500 hover:text-brand-600 dark:text-brand-400 dark:hover:text-brand-300"
          >
            Hide settings
          </button>
        )}
      </dl>
    </div>
  )
}
