import { FormField, Input } from '@/components/ui'

interface Props {
  value: string
  error: string | undefined
  onChange: (value: string) => void
}

export function ExpiryField(props: Props) {
  return (
    <FormField label="Expires" note="optional" error={props.error}>
      {(field) => (
        <Input
          {...field}
          type="datetime-local"
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}
