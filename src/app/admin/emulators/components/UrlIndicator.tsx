'use client'

import { LinkIcon, UnlinkIcon } from 'lucide-react'
import { TableButton } from '@/components/ui'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  url?: string | null
  label: string
}

export function UrlIndicator(props: Props) {
  const isPresent = Boolean(props.url)
  const title = props.url || 'No URL'
  const Icon = isPresent ? LinkIcon : UnlinkIcon

  return (
    <div className="inline-flex">
      <TableButton
        title={title}
        icon={Icon}
        color={isPresent ? 'blue' : 'gray'}
        disabled={!isPresent}
        onClick={() => {
          if (props.url) copyToClipboard(props.url, props.label)
        }}
      />
    </div>
  )
}
