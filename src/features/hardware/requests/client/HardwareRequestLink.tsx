import { buttonVariants } from '@/components/ui/Button'
import { env } from '@/lib/env'

interface Props {
  hardwareType: 'CPU' | 'GPU'
}

export function HardwareRequestLink(props: Props) {
  const url = new URL(env.GITHUB_NEW_ISSUE_URL)
  url.searchParams.set('template', `${props.hardwareType.toLowerCase()}_request.yml`)
  url.searchParams.set('title', `[${props.hardwareType} Request]: `)
  return (
    <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
      Missing your {props.hardwareType}?{' '}
      <a
        href={url.toString()}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: 'link', size: 'sm', className: 'h-auto p-0' })}
      >
        Request a {props.hardwareType} on GitHub
      </a>
    </p>
  )
}
