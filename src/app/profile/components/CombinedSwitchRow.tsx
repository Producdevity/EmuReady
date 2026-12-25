import { SwitchRow } from '@/components/ui'
import { UNDO_MS } from '@/hooks/useUndoableAction'
import toast from '@/lib/toast'

interface Props<TId extends string> {
  label: string
  detail?: string
  /** The settings behind the switch, with the names used when only some are on. */
  settings: { id: TId; name: string; isOn: boolean }[]
  onChange: (ids: TId[], isOn: boolean) => void
}

const nameList = new Intl.ListFormat('en')

/** One switch for one or more settings. It is mixed while they differ. */
export function CombinedSwitchRow<TId extends string>(props: Props<TId>) {
  const { settings } = props
  const on = settings.filter((setting) => setting.isOn)
  const off = settings.filter((setting) => !setting.isOn)
  const isMixed = on.length > 0 && off.length > 0

  function change(isOn: boolean) {
    props.onChange(
      settings.map((setting) => setting.id),
      isOn,
    )
    if (!isMixed) return
    toast.success(`${props.label}: all turned on`, {
      duration: UNDO_MS,
      action: {
        label: 'Undo',
        onClick: () =>
          props.onChange(
            off.map((setting) => setting.id),
            false,
          ),
      },
    })
  }

  return (
    <SwitchRow
      label={props.label}
      detail={
        isMixed ? `On for ${nameList.format(on.map((setting) => setting.name))} only` : props.detail
      }
      isGroup={settings.length > 1}
      checked={isMixed ? 'mixed' : on.length > 0}
      onChange={change}
    />
  )
}
