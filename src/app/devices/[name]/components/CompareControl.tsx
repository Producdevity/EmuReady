import { Gamepad2, X } from 'lucide-react'
import { useState } from 'react'
import { Button, Dialog } from '@/components/ui'
import { ComparePicker } from './ComparePicker'
import { type Comparison } from './useComparison'

interface Props {
  deviceId: string
  comparison: Comparison
}

export function CompareControl(props: Props) {
  const { other, isPending, compareWith } = props.comparison
  const [isChoosing, setIsChoosing] = useState(false)

  return (
    <>
      <div className="flex min-w-0 gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={Gamepad2}
          disabled={isPending}
          onClick={() => setIsChoosing(true)}
          className="min-w-0 shrink"
        >
          <span className="truncate">
            {other ? `Compared with ${other.modelName}` : 'Compare with another device'}
          </span>
        </Button>
        {other && (
          <Button
            variant="secondary"
            size="sm"
            icon={X}
            aria-label="Stop comparing"
            onClick={() => compareWith(null)}
            className="w-10 px-0"
          />
        )}
      </div>
      <Dialog open={isChoosing} onOpenChange={setIsChoosing}>
        {isChoosing && (
          <ComparePicker
            deviceId={props.deviceId}
            onPick={(id) => {
              setIsChoosing(false)
              compareWith(id)
            }}
          />
        )}
      </Dialog>
    </>
  )
}
