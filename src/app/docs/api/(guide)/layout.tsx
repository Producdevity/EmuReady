import { type PropsWithChildren } from 'react'
import { DocsNav } from './DocsNav'

export default function DocsLayout(props: PropsWithChildren) {
  return (
    <div className="page-width grid grid-cols-1 items-start gap-6 pt-6 pb-8 desk:grid-cols-[20rem_minmax(0,1fr)] desk:gap-8 desk:pt-10">
      <DocsNav />
      <article className="max-w-3xl min-w-0">{props.children}</article>
    </div>
  )
}
