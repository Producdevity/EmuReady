import { env } from '@/lib/env'

interface Props {
  hardwareType: 'CPU' | 'GPU'
}

const NAMES: Record<Props['hardwareType'], string> = { CPU: 'processor', GPU: 'graphics card' }

export function HardwareRequestLink(props: Props) {
  const url = new URL(env.GITHUB_NEW_ISSUE_URL)
  url.searchParams.set('template', `${props.hardwareType.toLowerCase()}_request.yml`)
  url.searchParams.set('title', `[${props.hardwareType} Request]: `)

  return (
    <a
      href={url.toString()}
      target="_blank"
      rel="noopener noreferrer"
      className="relative touch-area font-medium text-accent hover:underline"
    >
      {`Request a ${NAMES[props.hardwareType]}`}
    </a>
  )
}
