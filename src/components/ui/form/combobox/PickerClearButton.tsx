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
      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-gray-500 hover:text-gray-700 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none focus-visible:ring-inset dark:text-gray-400 dark:hover:text-gray-200"
    >
      <X className="size-4" />
    </button>
  )
}
