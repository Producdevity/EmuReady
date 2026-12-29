'use client'

interface Props {
  code: string
}

/** Runs while the browser reads the HTML of the page. React warns about scripts it renders itself. */
export function InlineScript(props: Props) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: props.code }}
    />
  )
}
