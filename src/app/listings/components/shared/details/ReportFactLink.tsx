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
  return URL.canParse(href) ? new URL(href).hostname.replace(/^www\./, '') : href
}
