import { useState } from 'react'

interface Section<Name extends string> {
  name: Name
  entries: readonly { id: string }[]
}

interface Options<Name extends string> {
  /** The sections in the list, from top to bottom. */
  sections: readonly Section<Name>[]
  shownId: string | null
  getHref: (id: string) => string
}

/** An entry can be in several sections. Only the pressed row, or else the first, is highlighted. */
export function useCatalogSections<Name extends string>(options: Options<Name>) {
  const { sections, shownId, getHref } = options
  const [pressed, setPressed] = useState<{ section: Name; id: string } | null>(null)

  const holders = sections
    .filter((section) => section.entries.some((entry) => entry.id === shownId))
    .map((section) => section.name)
  const selected =
    pressed && pressed.id === shownId && holders.includes(pressed.section)
      ? pressed.section
      : holders[0]

  return {
    getRowProps: (section: Name, id: string) => ({
      href: getHref(id),
      scroll: false,
      isSelected: id === shownId && section === selected,
      onClick: () => setPressed({ section, id }),
    }),
  }
}
