import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { AdminFacts, type AdminFact } from './AdminFacts'

export interface AdminPageProps {
  title: string
  subtitle?: ReactNode
  /** For example the picture of a person. */
  leading?: ReactNode
  /** The list this record belongs to. */
  back?: { href: string; label: string }
  /** For example the status of the record. */
  badge?: ReactNode
  actions?: ReactNode
  facts?: readonly AdminFact[]
  /** On a phone an open record takes the place of the page. The title stays for screen readers. */
  isHeaderHiddenOnPhone?: boolean
  children: ReactNode
}

export function AdminPage(props: AdminPageProps) {
  const hasActions = Boolean(props.badge) || Boolean(props.actions)
  const hiddenOnPhone = props.isHeaderHiddenOnPhone && 'max-desk:hidden'

  return (
    <>
      {props.back && (
        <Button asChild variant="secondary" size="sm" className="mb-5">
          <Link href={props.back.href}>
            <ChevronLeft aria-hidden />
            {props.back.label}
          </Link>
        </Button>
      )}
      <div className={cn(props.isHeaderHiddenOnPhone && 'max-desk:sr-only')}>
        <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3.5">
          <div className="mr-auto flex min-w-0 items-center gap-4">
            {props.leading}
            <div className="min-w-0">
              <h1 className="text-title wrap-anywhere">{props.title}</h1>
              {props.subtitle && (
                <div className={cn('mt-1 wrap-anywhere text-soft', hiddenOnPhone)}>
                  {props.subtitle}
                </div>
              )}
            </div>
          </div>
          {hasActions && (
            <div className={cn('flex max-w-full flex-wrap items-center gap-3', hiddenOnPhone)}>
              {props.badge}
              {props.actions}
            </div>
          )}
        </header>
        {props.facts && (
          <div className={cn(hiddenOnPhone)}>
            <AdminFacts facts={props.facts} />
          </div>
        )}
      </div>
      {props.children}
    </>
  )
}
