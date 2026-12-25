import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useEffect, useRef } from 'react'
import { buttonVariants } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  subtitle: string
  controls: ReactNode
  list: ReactNode
  detail: ReactNode
  /** The entry in the address. On a phone it takes the place of the list. */
  openId: string | null
  backHref: string
  backLabel: string
}

export function CatalogLayout(props: Props) {
  const isDetailOpen = props.openId !== null
  const detailRef = useRef<HTMLDivElement>(null)

  const lastOpenId = useRef(props.openId)

  useEffect(() => {
    if (lastOpenId.current === props.openId) return
    lastOpenId.current = props.openId

    if (detailRef.current) detailRef.current.scrollTop = 0
    if (props.openId && !window.matchMedia(WIDE_QUERY).matches) {
      window.scrollTo({ top: 0 })
      detailRef.current?.focus({ preventScroll: true })
    }
  }, [props.openId])

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <Link
        href={props.backHref}
        scroll={false}
        className={cn(
          buttonVariants({ variant: 'secondary', size: 'sm' }),
          'mb-5 desk:hidden',
          !isDetailOpen && 'hidden',
        )}
      >
        <ChevronLeft aria-hidden className="size-4" />
        {props.backLabel}
      </Link>
      <header className={cn('mb-6', isDetailOpen && 'max-desk:sr-only')}>
        <h1 className="text-title">{props.title}</h1>
        <p className="mt-1 text-soft">{props.subtitle}</p>
      </header>
      <div className="grid items-start gap-8 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className={cn('min-w-0', isDetailOpen && 'max-desk:hidden')}>
          <div className="mb-6 space-y-3.5">{props.controls}</div>
          {props.list}
        </div>
        <div
          ref={detailRef}
          tabIndex={-1}
          className={cn(
            'min-w-0 outline-none scrollbar-hide desk:sticky desk:top-[calc(var(--header-height)+1rem)] desk:-m-4 desk:max-h-[calc(100dvh-var(--header-height)-1rem)] desk:overflow-y-auto desk:p-4',
            !isDetailOpen && 'max-desk:hidden',
          )}
        >
          {props.detail}
        </div>
      </div>
    </div>
  )
}
