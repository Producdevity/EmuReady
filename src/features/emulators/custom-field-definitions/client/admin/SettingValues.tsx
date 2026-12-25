import { Plus, X } from 'lucide-react'
import { useId } from 'react'
import { SortableList } from '@/components/admin'
import { Button, Input } from '@/components/ui'
import {
  createValueDraft,
  type SettingDraft,
  type SettingErrors,
  type SettingValueDraft,
} from './setting-draft'

interface Props {
  draft: SettingDraft
  errors: SettingErrors
  onChange: (changes: Partial<SettingDraft>) => void
}

/** The values of a list. Reports store the value, people see the label. */
export function SettingValues(props: Props) {
  const { draft, errors } = props
  const id = useId()

  function changeOptions(options: SettingValueDraft[]) {
    const isDefaultGone = !options.some((option) => option.value === draft.defaultValue)
    props.onChange({ options, ...(isDefaultGone && { defaultValue: '' }) })
  }

  function changeOption(key: string, changes: Partial<SettingValueDraft>) {
    changeOptions(
      draft.options.map((option) => (option.key === key ? { ...option, ...changes } : option)),
    )
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium">Values</legend>
      <p className="mb-2 text-sm text-soft">Reports store the value. People see the label.</p>
      {draft.options.length > 0 && (
        <SortableList
          id={id}
          label="Values"
          items={draft.options}
          getName={(option, index) => option.label || `value ${index + 1}`}
          onMove={(from, to) => {
            const options = [...draft.options]
            options.splice(to, 0, ...options.splice(from, 1))
            changeOptions(options)
          }}
          renderItem={(option, index, handle) => {
            const position = index + 1
            const valueError = errors[`options.${index}.value`]
            const labelError = errors[`options.${index}.label`]
            const error = valueError ?? labelError
            const errorId = `${id}-${option.key}`

            return (
              <div className="px-2 py-2">
                <div className="flex items-center gap-2">
                  {handle}
                  <Input
                    size="sm"
                    aria-label={`Value ${position}`}
                    aria-invalid={valueError ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    placeholder="Value"
                    value={option.value}
                    onChange={({ target }) => changeOption(option.key, { value: target.value })}
                  />
                  <Input
                    size="sm"
                    aria-label={`Label ${position}`}
                    aria-invalid={labelError ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    placeholder="Label"
                    value={option.label}
                    onChange={({ target }) => changeOption(option.key, { label: target.value })}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    icon={X}
                    aria-label={`Remove ${option.label || `value ${position}`}`}
                    onClick={() => changeOptions(draft.options.filter((item) => item !== option))}
                  />
                </div>
                {error && (
                  <p id={errorId} className="mt-1.5 px-2 text-sm text-danger">
                    {error}
                  </p>
                )}
              </div>
            )
          }}
        />
      )}
      {errors.options && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errors.options}
        </p>
      )}
      <Button
        variant="secondary"
        size="sm"
        icon={Plus}
        className="mt-3"
        onClick={() => changeOptions([...draft.options, createValueDraft()])}
      >
        Add value
      </Button>
    </fieldset>
  )
}
