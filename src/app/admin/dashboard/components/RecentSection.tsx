import Link from 'next/link'
import { Children, type ReactNode } from 'react'
import { Button, Card, List, Section } from '@/components/ui'

interface Props {
  title: string
  /** Stands under the title. */
  note?: string
  viewAllHref?: string
  empty: string
  children: ReactNode
}

export function RecentSection(props: Props) {
  return (
    <Section
      title={props.title}
      actions={
        props.viewAllHref && (
          <Button asChild variant="secondary" size="sm">
            <Link href={props.viewAllHref}>
              View all
              <span className="sr-only">{`: ${props.title}`}</span>
            </Link>
          </Button>
        )
      }
    >
      {props.note && <p className="-mt-2 mb-3 text-sm text-soft">{props.note}</p>}
      {Children.count(props.children) > 0 ? (
        <List>{props.children}</List>
      ) : (
        <Card>
          <p className="text-soft">{props.empty}</p>
        </Card>
      )}
    </Section>
  )
}
