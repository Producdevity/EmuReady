interface Props {
  href: string
}

export function ReportFactLink(props: Props) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      className="relative break-all touch-area text-accent hover:underline"
    >
      {getHost(props.href)}
    </a>
  )
}

function getHost(href: string): string {
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return href
  }
}
