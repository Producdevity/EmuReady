import { Copy } from 'lucide-react'
import { Button } from '@/components/ui'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  fileName: string
  value: string
}

export function Checksum(props: Props) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-well py-2.5 pr-2.5 pl-4 text-sm shadow-sunken">
      <p className="min-w-0 flex-1">
        <span className="block text-soft">SHA-256 of {props.fileName}</span>
        <span className="block font-mono wrap-anywhere">{props.value}</span>
      </p>
      <Button
        variant="secondary"
        size="sm"
        icon={Copy}
        onClick={() => copyToClipboard(props.value, 'checksum')}
      >
        Copy
      </Button>
    </div>
  )
}
