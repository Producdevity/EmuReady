import { type ReactNode } from 'react'
import { Card } from '@/components/ui'

interface Props {
  title: string
  detail: string
  children?: ReactNode
}

export function ResultsMessage(props: Props) {
  return (
    <Card className="max-w-170 p-5 desk:p-8">
      <div role="alert">
        <h2 className="text-section">{props.title}</h2>
        <p className="mt-1.5 text-soft">{props.detail}</p>
      </div>
      {props.children && <div className="mt-5">{props.children}</div>}
    </Card>
  )
}
