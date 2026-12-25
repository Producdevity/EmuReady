'use client'

import { useEffect, useState } from 'react'
import { PageMenu } from '@/components/ui'

interface Props {
  sections: { id: string; title: string }[]
}

export function LegalContents(props: Props) {
  const { sections } = props
  const [currentId, setCurrentId] = useState(sections[0]?.id ?? '')

  useEffect(() => {
    const visibleIds = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visibleIds.add(entry.target.id)
          else visibleIds.delete(entry.target.id)
        }
        const first = sections.find((section) => visibleIds.has(section.id))
        if (first) setCurrentId(first.id)
      },
      { rootMargin: '-100px 0px -60% 0px' },
    )
    for (const section of sections) {
      const element = document.getElementById(section.id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <PageMenu
      label="On this page"
      items={sections.map((section) => ({ title: section.title, href: `#${section.id}` }))}
      current={`#${currentId}`}
    />
  )
}
