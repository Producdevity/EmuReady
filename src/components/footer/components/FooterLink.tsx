import Link from 'next/link'

interface Props {
  href: string
  label: string
}

const className = 'inline-block py-1 hover:text-ink'

export function FooterLink(props: Props) {
  return (
    <li>
      {props.href.startsWith('/') ? (
        <Link href={props.href} className={className}>
          {props.label}
        </Link>
      ) : (
        <a href={props.href} target="_blank" rel="noopener noreferrer" className={className}>
          {props.label}
        </a>
      )}
    </li>
  )
}
