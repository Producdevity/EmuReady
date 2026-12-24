import { Globe } from 'lucide-react'

interface Props {
  provider: string
}

export function ProviderIcon(props: Props) {
  switch (props.provider.toLowerCase()) {
    case 'google':
      return <span className="text-sm font-bold text-blue-500">G</span>
    case 'github':
      return <span className="text-sm font-bold text-gray-900 dark:text-white">GH</span>
    case 'apple':
      return <span className="text-sm font-bold text-gray-900 dark:text-white">A</span>
    case 'discord':
      return <span className="text-sm font-bold text-indigo-500">D</span>
    default:
      return <Globe className="w-4 h-4 text-gray-500" />
  }
}
