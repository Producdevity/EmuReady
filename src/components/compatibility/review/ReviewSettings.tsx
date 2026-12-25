'use client'

import { useState } from 'react'
import {
  type CompatibilityCustomFieldValue,
  CompatibilityReportCustomFieldValue,
} from '@/components/compatibility/custom-fields'
import { Button, DetailList, DetailRow } from '@/components/ui'
import { isCustomFieldValueEmpty } from '@/utils/custom-fields'
import { sortCustomFieldsByCategory } from '@/utils/sortCustomFields'
import { formatCountLabel } from '@/utils/text'

const COLLAPSED_COUNT = 3

interface Props {
  fieldValues: readonly CompatibilityCustomFieldValue[]
  listClassName?: string
}

export function ReviewSettings(props: Props) {
  const [isExpanded, setIsExpanded] = useState(false)
  const settings = sortCustomFieldsByCategory(
    props.fieldValues.filter((fieldValue) => !isCustomFieldValueEmpty(fieldValue.value)),
  ).flatMap((group) => group.fields)

  if (settings.length === 0) return null

  const hiddenCount = settings.length - COLLAPSED_COUNT

  return (
    <div>
      <div className="mb-2 flex min-h-10 items-center justify-between gap-4">
        <h3 className="font-semibold">Emulator Settings</h3>
        {hiddenCount > 0 && (
          <Button variant="link" size="sm" onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? 'Show less' : `Show ${formatCountLabel('more setting', hiddenCount)}`}
          </Button>
        )}
      </div>
      <DetailList className={props.listClassName}>
        {(isExpanded ? settings : settings.slice(0, COLLAPSED_COUNT)).map((fieldValue, index) => (
          <DetailRow
            key={fieldValue.id ?? fieldValue.customFieldDefinition.id ?? index}
            label={fieldValue.customFieldDefinition.label}
          >
            <CompatibilityReportCustomFieldValue fieldValue={fieldValue} />
          </DetailRow>
        ))}
      </DetailList>
    </div>
  )
}
