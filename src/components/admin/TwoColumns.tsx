import { type PropsWithChildren } from 'react'

export function TwoColumns(props: PropsWithChildren) {
  return (
    <div className="grid grid-cols-1 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {props.children}
    </div>
  )
}
