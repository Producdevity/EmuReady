import { type LucideIcon, Plus, X } from 'lucide-react'
import { useState } from 'react'
import {
  Button,
  Card,
  EmptyState,
  IconTile,
  List,
  ListRow,
  PickerButton,
  Section,
} from '@/components/ui'
import { type RemoteOptions, type SelectOption } from '@/components/ui/form/combobox/types'

interface Props {
  title: string
  icon: LucideIcon
  addLabel: string
  searchPlaceholder: string
  emptyText: string
  saved: SelectOption[]
  options: RemoteOptions<SelectOption>
  /** Both resolve when the saved list is up to date again, also after an error. */
  onAdd: (id: string, nextIds: string[]) => Promise<void>
  onRemove: (id: string, nextIds: string[]) => Promise<void>
}

export function HardwareList(props: Props) {
  const [draft, setDraft] = useState<SelectOption[] | null>(null)
  const items = draft ?? props.saved

  async function change(id: string, next: SelectOption[], save: Props['onAdd']) {
    setDraft(next)
    await save(
      id,
      next.map((item) => item.id),
    )
    setDraft((current) => (current === next ? null : current))
  }

  function add(option: SelectOption) {
    if (items.some((item) => item.id === option.id)) return
    void change(option.id, [...items, option], props.onAdd)
  }

  function remove(id: string) {
    void change(
      id,
      items.filter((item) => item.id !== id),
      props.onRemove,
    )
  }

  return (
    <Section
      title={props.title}
      actions={
        <PickerButton
          label={props.addLabel}
          icon={Plus}
          options={props.options}
          chosen={items}
          onPick={add}
          searchPlaceholder={props.searchPlaceholder}
        />
      }
    >
      {items.length === 0 ? (
        <Card>
          <EmptyState title={props.emptyText} className="py-4" />
        </Card>
      ) : (
        <List>
          {items.map((item) => (
            <ListRow
              key={item.id}
              leading={<IconTile icon={props.icon} />}
              title={item.name}
              detail={item.description}
              trailing={
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-10 rounded-button-sm"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => remove(item.id)}
                >
                  <X aria-hidden />
                </Button>
              }
            />
          ))}
        </List>
      )}
    </Section>
  )
}
