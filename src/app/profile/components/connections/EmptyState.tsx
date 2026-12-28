import { Users } from 'lucide-react'

interface Props {
  message: string
}

export function EmptyState(props: Props) {
  return (
    <div className="text-center py-8">
      <Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
      <p className="text-gray-500 dark:text-gray-400">{props.message}</p>
    </div>
  )
}
