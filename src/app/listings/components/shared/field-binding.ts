import type { RefCallBack } from 'react-hook-form'

/** The part of a react-hook-form `useController` result that a field component reads. */
export interface FieldBinding<TValue> {
  field: {
    name: string
    value: TValue
    onChange: (...event: unknown[]) => void
    onBlur: () => void
    ref: RefCallBack
  }
  fieldState: { error?: { message?: string } }
}
