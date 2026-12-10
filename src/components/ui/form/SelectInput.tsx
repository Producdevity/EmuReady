import { type AriaAttributes, type ChangeEventHandler, type ReactNode, useId } from 'react'
import { Input } from '@/components/ui'

interface Option {
  id: string
  name: string
}

interface Props {
  id?: string
  leftIcon?: ReactNode
  label: string
  hideLabel?: boolean
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  className?: string
  options: Option[]
  'aria-required'?: AriaAttributes['aria-required']
  'aria-invalid'?: AriaAttributes['aria-invalid']
  'aria-describedby'?: string
}

export function SelectInput(props: Props) {
  const generatedId = useId()
  const id = props.id ?? generatedId

  return (
    <div>
      {!props.hideLabel && (
        <label htmlFor={id} className="block mb-1 font-medium">
          {props.label}
        </label>
      )}
      <Input
        id={id}
        aria-label={props.hideLabel ? props.label : undefined}
        aria-required={props['aria-required']}
        aria-invalid={props['aria-invalid']}
        aria-describedby={props['aria-describedby']}
        leftIcon={props.leftIcon}
        name={props.label}
        as="select"
        value={props.value}
        onChange={props.onChange}
        className={props.className}
      >
        <option value="" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">
          Select {props.label}
        </option>
        {props.options?.map((option) => (
          <option
            key={option.id}
            value={option.id}
            className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            {option.name}
          </option>
        ))}
      </Input>
    </div>
  )
}
