import type { RefCallBack } from 'react-hook-form'

/** Structural, so one form component serves the Handheld and PC form types. */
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
