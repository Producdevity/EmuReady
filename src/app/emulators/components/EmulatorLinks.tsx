import { ExternalLink } from 'lucide-react'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  emulator: Pick<
    RouterOutput['emulators']['byId'],
    'officialUrl' | 'repositoryUrl' | 'androidGithubRepoUrl'
  >
}

export function EmulatorLinks(props: Props) {
  const links = [
    { label: 'Official site', url: props.emulator.officialUrl },
    { label: 'Repository', url: props.emulator.repositoryUrl },
    { label: 'Android repository', url: props.emulator.androidGithubRepoUrl },
  ].flatMap(({ label, url }) => (url ? [{ label, url }] : []))

  if (links.length === 0) return null

  return (
    <ul className="mt-4.5 flex flex-wrap gap-x-5 gap-y-1">
      {links.map((link) => (
        <li key={link.label}>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center pointer-coarse:min-h-11 gap-1.5 font-semibold text-accent hover:underline"
          >
            {link.label}
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        </li>
      ))}
    </ul>
  )
}
