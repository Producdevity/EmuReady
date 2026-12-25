import { useMemo } from 'react'
import { parseMarkdown } from '@/utils/markdown'

interface Props {
  content: string
  className: string
}

export default function ParsedMarkdown(props: Props) {
  const html = useMemo(() => parseMarkdown(props.content), [props.content])

  return <div className={props.className} dangerouslySetInnerHTML={{ __html: html }} />
}
