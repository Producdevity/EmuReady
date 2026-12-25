import { type PropsWithChildren } from 'react'

interface Props extends PropsWithChildren {
  /** Says what the count opens. */
  label: string
  onClick: () => void
}

export function StatButton(props: Props) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className="-my-2.5 min-h-11 min-w-11 cursor-pointer text-right text-accent underline-offset-4 hover:underline"
    >
      {props.children}
      <span className="sr-only">{`, ${props.label}`}</span>
    </button>
  )
}
