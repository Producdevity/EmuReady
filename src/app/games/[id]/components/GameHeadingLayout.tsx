import { type ReactNode } from 'react'
import { Cover } from '@/components/ui/Cover'

interface Props {
  title: string
  cover: string
  details: ReactNode
  actions: ReactNode
  children: ReactNode
}

export function GameHeadingLayout(props: Props) {
  return (
    <header className="mb-8 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4.5 gap-y-4 desk:grid-cols-[auto_minmax(0,1fr)_auto] desk:items-start desk:gap-x-6">
      <Cover
        title={props.title}
        src={props.cover}
        size="page"
        preload
        className="desk:row-span-2"
      />
      <div className="min-w-0">
        <h1 className="text-[1.625rem] leading-[1.2] font-semibold text-balance wrap-anywhere desk:text-title">
          {props.title}
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-soft">
          {props.details}
        </div>
      </div>
      <div className="flex flex-wrap gap-3 empty:hidden max-desk:col-span-2">{props.actions}</div>
      <div className="col-span-2">{props.children}</div>
    </header>
  )
}
