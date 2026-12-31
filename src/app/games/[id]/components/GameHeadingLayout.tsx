import { type ReactNode } from 'react'
import { Cover } from '@/components/ui/Cover'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

interface Props {
  title: string | null
  cover: string | null
  details: ReactNode
  device?: ReactNode
  actions?: ReactNode
  children: ReactNode
}

export function GameHeadingLayout(props: Props) {
  return (
    <header
      className={cn(
        'mb-6 grid grid-cols-[auto_minmax(0,1fr)] large-text:grid-cols-1 items-start gap-x-5 gap-y-3 desk:grid-rows-[auto_1fr] desk:gap-x-6.5',
        props.device
          ? 'desk:grid-cols-[auto_minmax(0,1fr)_auto_auto]'
          : 'desk:grid-cols-[auto_minmax(0,1fr)_auto]',
      )}
    >
      {props.title === null ? (
        <Skeleton className="row-span-2 large-text:row-span-1 aspect-3/4 w-24 rounded-cover desk:w-40" />
      ) : (
        <Cover
          title={props.title}
          src={props.cover}
          size="page"
          preload
          className="row-span-2 large-text:row-span-1"
        />
      )}
      <div className="min-w-0">
        {props.title === null ? (
          <Skeleton className="my-1 h-6 w-56 max-w-full" />
        ) : (
          <h1 className="text-2xl leading-7 font-semibold text-balance wrap-anywhere desk:text-title desk:leading-10">
            {props.title}
          </h1>
        )}
        <div className="flex flex-wrap items-center gap-x-3 text-soft">{props.details}</div>
      </div>
      {props.device && (
        <div className="max-desk:order-1 max-desk:col-span-full max-desk:mt-2.5 desk:-mr-3.5 desk:pt-2.5">
          {props.device}
        </div>
      )}
      <div className="flex gap-3 empty:hidden max-desk:grid max-desk:auto-cols-max max-desk:grid-flow-col max-desk:grid-rows-[auto_auto] max-desk:gap-2 desk:pt-2.5">
        {props.actions}
      </div>
      <div
        className={cn(
          'max-desk:order-1 max-desk:col-span-full desk:col-start-2 desk:-col-end-1',
          !props.device && 'max-desk:mt-2.5',
        )}
      >
        {props.children}
      </div>
    </header>
  )
}
