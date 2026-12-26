import { Button } from '@/components/ui'
import { KeyHint } from '@/components/ui/KeyHint'
import { getShortcutsLabel } from './shortcuts-label'

const KEYS = [
  { name: 'J', action: 'next' },
  { name: 'K', action: 'previous' },
  { name: 'X', action: 'select' },
  { name: 'E', action: 'edit' },
  { name: 'Z', action: 'undo' },
]

interface Props {
  isOn: boolean
  onToggle: () => void
}

export function ShortcutsLine(props: Props) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-soft max-desk:hidden">
      {props.isOn && (
        <ul className="contents">
          {KEYS.map((key) => (
            <li key={key.name} className="flex items-center gap-1.5">
              <span className="sr-only">{key.name}</span>
              <KeyHint name={key.name} />
              <span>{key.action}</span>
            </li>
          ))}
        </ul>
      )}
      <Button variant="link" onClick={props.onToggle} className="h-8 px-0 text-sm">
        {getShortcutsLabel(props.isOn)}
      </Button>
    </div>
  )
}
