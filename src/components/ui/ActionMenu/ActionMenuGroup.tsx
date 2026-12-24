import { type PropsWithChildren } from 'react'

interface Props extends PropsWithChildren {
  label: string
}

export function ActionMenuGroup(props: Props) {
  return (
    <fieldset className="min-w-0 not-first:mt-2">
      <legend className="px-3 pt-1.5 pb-1 text-sm text-soft">{props.label}</legend>
      {props.children}
    </fieldset>
  )
}
