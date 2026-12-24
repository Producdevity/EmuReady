import { GitHubIcon } from '@/components/icons'
import { env } from '@/lib/env'

interface Props {
  systemName: string
}

export function NoEmulators(props: Props) {
  return (
    <p>
      No emulators found for <strong>{props.systemName}</strong>. Try a different search, or{' '}
      <a
        href={env.GITHUB_REQUEST_EMULATOR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
      >
        <GitHubIcon className="inline w-4 h-4 mr-1" />
        request an emulator
      </a>
      .
    </p>
  )
}
