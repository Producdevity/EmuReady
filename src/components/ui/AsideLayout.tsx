import { type ReactNode } from 'react'

interface Props {
  aside: ReactNode
  children: ReactNode
}

/** The aside stays in view next to a long column, and follows it on a phone. */
export function AsideLayout(props: Props) {
  return (
    <div className="grid items-start gap-x-7 gap-y-6 desk:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="min-w-0 space-y-4">{props.children}</div>
      <div className="min-w-0 scrollbar-hide desk:sticky desk:top-[calc(var(--header-height)+1rem)] desk:-m-4 desk:max-h-[calc(100dvh-var(--header-height)-1rem)] desk:overflow-y-auto desk:p-4">
        {props.aside}
      </div>
    </div>
  )
}
