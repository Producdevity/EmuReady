import { type ReactNode, useId } from 'react'

interface Props {
  title: ReactNode
  actions?: ReactNode
  id?: string
  className?: string
  children: ReactNode
}

export function Section(props: Props) {
  const titleId = useId()

  return (
    <section id={props.id} aria-labelledby={titleId} className={props.className}>
      <header className="mb-4 print:break-after-avoid flex flex-wrap items-center gap-x-4 gap-y-2.5 not-large-text:has-[>a:only-of-type]:flex-nowrap not-large-text:[&>a]:shrink-0">
        <h2 id={titleId} className="mr-auto text-section">
          {props.title}
        </h2>
        {props.actions}
      </header>
      {props.children}
    </section>
  )
}
