import { type ReactNode } from 'react'
import { Card } from './Card'

interface Props {
  title: string
  detail?: ReactNode
  /** Stands above the title, such as a status code. */
  leading?: ReactNode
  /** The ways on from here. */
  children?: ReactNode
}

/** Takes the place of a page that can't be shown, or tells how something ended. */
export function NoticePage(props: Props) {
  return (
    <div className="page-width py-8 desk:py-16">
      <Card className="mx-auto max-w-115 desk:p-9">
        <div aria-live="polite">
          {props.leading}
          <h1 className="text-title">{props.title}</h1>
          {props.detail && <p className="mt-1.5 text-soft">{props.detail}</p>}
        </div>
        {props.children && <div className="mt-5 flex flex-wrap gap-3">{props.children}</div>}
      </Card>
    </div>
  )
}
