import { Card, List, ListRow } from '@/components/ui'
import { CUSTOM_FIELD_TYPE_LABELS } from '@/features/emulators/shared/custom-field-types'
import { FilterValueSchema } from '@/schemas/common'
import { type Template } from './template-draft'

interface Props {
  template: Template
}

/** The template for people who can use the list but not change it. */
export function TemplateDetails(props: Props) {
  const { template } = props

  return (
    <Card>
      <h2 className="text-section">{template.name}</h2>
      {template.description && <p className="mt-1 text-soft">{template.description}</p>}
      <List surface="flat" aria-label="Settings" className="mt-4">
        {template.fields.map((field) => {
          const options = FilterValueSchema.array().safeParse(field.options).data ?? []
          return (
            <ListRow
              key={field.id}
              title={field.label}
              detail={[
                field.name,
                ...(field.categoryName ? [field.categoryName] : []),
                ...(field.isRequired ? ['required'] : []),
                ...(options.length > 0 ? [options.map((option) => option.label).join(' / ')] : []),
              ].join(', ')}
              trailing={<span className="text-soft">{CUSTOM_FIELD_TYPE_LABELS[field.type]}</span>}
            />
          )
        })}
      </List>
      <p className="mt-3.5 text-sm text-soft">Only a Super Admin can change templates.</p>
    </Card>
  )
}
