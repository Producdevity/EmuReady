import { formatCustomFieldValue } from '@/utils/format-custom-field-value'
import { CustomFieldType } from '@orm'
import { type CompatibilityCustomFieldValue } from './types'

interface Props {
  fieldValue: CompatibilityCustomFieldValue
}

export function CompatibilityReportCustomFieldValue(props: Props) {
  const text = formatCustomFieldValue(props.fieldValue)

  if (props.fieldValue.customFieldDefinition.type === CustomFieldType.URL && text.trim()) {
    return (
      <a
        href={text}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-accent hover:underline"
      >
        {text}
      </a>
    )
  }

  return <span className="whitespace-pre-wrap">{text}</span>
}
