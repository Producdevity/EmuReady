'use client'

import { LinkIcon, UnlinkIcon } from 'lucide-react'
import { TableButton } from '@/components/ui'
import { copyToClipboard } from '@/utils/copyToClipboard'

export function UrlIndicator(props: { url?: string | null; label: string }) {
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
