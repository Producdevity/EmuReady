import { type PropsWithChildren } from 'react'

interface Props extends PropsWithChildren {
  isHidden?: boolean
}

export function HomeReportGrid(props: Props) {
  return (
    <div className="@container">
      <ul
        aria-hidden={props.isHidden}
        className="grid grid-cols-1 gap-3 @min-[40rem]:auto-rows-fr @min-[40rem]:grid-cols-2 @min-[62rem]:grid-cols-3 desk:gap-4"
      >
        {props.children}
      </ul>
    </div>
  )
}
