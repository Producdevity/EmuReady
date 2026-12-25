import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

interface Props {
  breadcrumbs: { label: string; href: string }[]
  /** Holds the h1. */
  title: ReactNode
  /** The ratings, beside the rest on a wide screen. */
  aside: ReactNode
  children: ReactNode
}

export function CatalogHero(props: Props) {
  return (
    <div className="grid grid-cols-1 items-center gap-x-9 gap-y-7 desk:grid-cols-[minmax(0,1fr)_28.75rem] xl:grid-cols-[minmax(0,1fr)_31.25rem] xl:gap-x-14">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap gap-2 text-soft">
          {props.breadcrumbs.map(({ label, href }, index) => (
            <Fragment key={href}>
              {index > 0 && <span aria-hidden>/</span>}
              <Link
                href={href}
                className="relative touch-area font-medium text-accent hover:underline"
              >
                {label}
              </Link>
            </Fragment>
          ))}
        </nav>
        {props.title}
        {props.children}
      </div>
      <div className="min-w-0">{props.aside}</div>
    </div>
  )
}
