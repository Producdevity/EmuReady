import { type ReactNode } from 'react'
import { LegalContents } from './LegalContents'

export interface LegalSection {
  title: string
  content: ReactNode
}

interface Props {
  title: string
  updatedOn: string
  sections: LegalSection[]
}

function getSectionId(title: string) {
  return title
    .toLowerCase()
    .replaceAll(/[^a-z]+/g, '-')
    .replaceAll(/^-|-$/g, '')
}

export function LegalPage(props: Props) {
  const sections = props.sections.map((section) => ({
    ...section,
    id: getSectionId(section.title),
  }))

  return (
    <div className="page-width grid grid-cols-1 items-start gap-6 pt-6 pb-8 desk:grid-cols-[20rem_minmax(0,1fr)] desk:gap-8 desk:pt-10">
      <LegalContents sections={sections.map(({ id, title }) => ({ id, title }))} />
      <article className="max-w-3xl">
        <h1 className="text-title">{props.title}</h1>
        <p className="mt-1 text-soft">Last updated: {props.updatedOn}</p>
        {sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="mt-8 space-y-3 leading-relaxed [&_a]:font-semibold [&_a]:wrap-anywhere [&_a]:text-accent [&_a]:hover:underline [&_h3]:mt-6 [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5"
          >
            <h2 className="text-section">{section.title}</h2>
            {section.content}
          </section>
        ))}
      </article>
    </div>
  )
}
