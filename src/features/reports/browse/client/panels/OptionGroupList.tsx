import { type OptionGroup } from './option-sections'
import { panelHeadingClassName } from './panel-classes'

interface Props {
  title: string
  groups: OptionGroup[]
  onOpen: (name: string) => void
}

export function OptionGroupList(props: Props) {
  return (
    <section>
      <h3 className={panelHeadingClassName}>{`${props.title}, ${props.groups.length}`}</h3>
      <ul className="grid grid-cols-2 gap-x-2 px-2 pb-2 desk:px-3">
        {props.groups.map((group) => (
          <li key={group.name}>
            <button
              type="button"
              onClick={() => props.onOpen(group.name)}
              className="flex min-h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-tag px-2 text-left text-[0.9375rem] font-medium hover:bg-well max-desk:min-h-11"
            >
              <span className="truncate">{group.name}</span>
              <span className="text-soft tabular-nums">{group.optionCount}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
