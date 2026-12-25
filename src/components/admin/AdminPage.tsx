import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { AdminFacts, type AdminFact } from './AdminFacts'

export interface AdminPageProps {
  title: string
  subtitle?: ReactNode
  /** The list this record belongs to. */
  back?: { href: string; label: string }
  /** Stands next to the title, for example a status. */
  badge?: ReactNode
  actions?: ReactNode
  facts?: readonly AdminFact[]
  /** On a phone an open record takes the place of the page, header included. */
  isHeaderHiddenOnPhone?: boolean
  children: ReactNode
}

export function AdminPage(props: AdminPageProps) {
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
      <div className={cn(props.isHeaderHiddenOnPhone && 'max-desk:hidden')}>
        <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3.5">
          <div className="mr-auto min-w-0">
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-title wrap-anywhere">
              {props.title}
              {props.badge}
            </h1>
            {props.subtitle && <p className="mt-1 text-soft">{props.subtitle}</p>}
          </div>
          {props.actions && (
            <div className="flex max-w-full flex-wrap items-center gap-3">{props.actions}</div>
          )}
        </header>
        {props.facts && <AdminFacts facts={props.facts} />}
      </div>
      {props.children}
    </>
  )
}
