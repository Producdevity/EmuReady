import { Code, Globe, type LucideIcon, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  emulator: {
    name: string
    officialUrl: string | null
    repositoryUrl: string | null
    androidGithubRepoUrl: string | null
  }
}

export function EmulatorAddresses(props: Props) {
  const { emulator } = props
  const addresses: { label: string; url: string | null; icon: LucideIcon }[] = [
    { label: 'Website', url: emulator.officialUrl, icon: Globe },
    { label: 'Source code', url: emulator.repositoryUrl, icon: Code },
    { label: 'Android releases', url: emulator.androidGithubRepoUrl, icon: Smartphone },
  ]

  return (
    <div className="-ml-2 flex">
      {addresses.map(({ label, url, icon }) => (
        <Button
          key={label}
          variant="ghost"
          size="icon"
          icon={icon}
          disabled={!url}
          aria-label={
            url ? `Copy address of ${emulator.name}: ${label}` : `${emulator.name}: no ${label}`
          }
          title={url ?? `No address: ${label}`}
          onClick={() => {
            if (url) copyToClipboard(url, 'address')
          }}
        />
      ))}
    </div>
  )
}
