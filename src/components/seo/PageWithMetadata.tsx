import { type PropsWithChildren } from 'react'

interface Props extends PropsWithChildren {
  structuredData: Record<string, unknown>[]
}

export function PageWithMetadata(props: Props) {
  return (
    <>
      {props.structuredData.map((data, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
        />
      ))}
      {props.children}
    </>
  )
}
