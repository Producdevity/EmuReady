import { type PropsWithChildren } from 'react'

/** A form and what it leads to, side by side where there is room. */
export function TwoColumns(props: PropsWithChildren) {
  return (
    <div className="grid grid-cols-1 items-start gap-7 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {props.children}
    </div>
  )
}
