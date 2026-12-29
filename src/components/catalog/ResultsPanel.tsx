import { type ReactNode } from 'react'

interface Props {
  control?: ReactNode
  children: ReactNode
}

export function ResultsPanel(props: Props) {
  return (
    <div className="rounded-card bg-well px-4 pt-4 pb-5 shadow-sunken desk:px-7 desk:pt-5 desk:pb-6">
      {props.control && <div className="mb-4">{props.control}</div>}
      {props.children}
    </div>
  )
}
