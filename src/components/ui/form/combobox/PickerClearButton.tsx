import { X } from 'lucide-react'

interface Props {
  fieldId: string
  label: string
  onClick: () => void
}

export function PickerClearButton(props: Props) {
  function handleClick() {
    props.onClick()
    // This button disappears with the value, so the focus moves to the field.
    document.getElementById(props.fieldId)?.focus()
  }

  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={handleClick}
      className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-r-field text-soft hover:text-ink focus-visible:-outline-offset-3"
    >
      <X className="size-4" />
    </button>
  )
}
