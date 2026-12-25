import { CompatibilityReportCustomFieldValue } from '@/components/compatibility/custom-fields'
import { cn } from '@/lib/utils'
import { formatDefaultValue, isDefaultValue } from '@/utils/format-custom-field-value'
import { CustomFieldType } from '@orm'
import { type DetailedReport } from './report'

interface Props {
  settings: DetailedReport['customFieldValues']
  /** Two columns where there is room. */
  isWide?: boolean
  /** Sets changed values apart from the others in the list. */
  isMarked?: boolean
}

export function ReportSettingRows(props: Props) {
  return (
    <dl className={cn('grid gap-x-10', props.isWide && 'desk:grid-cols-2')}>
      {props.settings.map((setting) => {
        const field = setting.customFieldDefinition
        const isLongText = field.type === CustomFieldType.TEXTAREA
        const isChanged = !isDefaultValue(setting)
        const defaultValue = isChanged ? formatDefaultValue(field) : null

        return (
          <div
            key={setting.id}
            className={cn(
              'min-h-11.5 border-t py-2 first:border-t-0',
              props.isWide && 'desk:nth-2:border-t-0',
              isLongText
                ? 'col-span-full'
                : 'grid grid-cols-[minmax(0,1fr)_fit-content(60%)] items-center gap-x-5',
            )}
          >
            <dt className="wrap-anywhere">{field.label}</dt>
            <dd className={cn('wrap-anywhere', !isLongText && 'text-right')}>
              <span
                className={cn(
                  isChanged || !props.isMarked ? 'font-semibold' : 'font-medium text-soft',
                  isChanged && props.isMarked && 'text-accent',
                )}
              >
                <CompatibilityReportCustomFieldValue fieldValue={setting} />
              </span>
              {defaultValue !== null && (
                <span className="block text-sm text-soft">Default: {defaultValue}</span>
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
