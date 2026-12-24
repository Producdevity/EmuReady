import { type ReactNode, useEffect } from 'react'
import { Card } from '@/components/ui'

interface Props {
  title: string
  detail: string
  children: ReactNode
}

/** What the page shows instead of the form once there is an answer. */
export function AddGameResult(props: Props) {
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <h1 className="mb-5 text-title">Add game</h1>
      <Card className="max-w-160">
        <output className="block">
          <strong className="block text-section wrap-anywhere">{props.title}</strong>
          <span className="mt-1 block text-soft">{props.detail}</span>
        </output>
        <div className="mt-5 flex flex-wrap gap-3">{props.children}</div>
      </Card>
    </div>
  )
}
