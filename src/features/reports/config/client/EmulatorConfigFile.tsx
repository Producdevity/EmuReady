'use client'

import { Copy, Download } from 'lucide-react'
import { useTheme } from 'next-themes'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import ini from 'react-syntax-highlighter/dist/esm/languages/prism/ini'
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json'
import { solarizedDarkAtom, solarizedlight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Button } from '@/components/ui'
import toast from '@/lib/toast'
import { EMULATOR_CONFIG_FORMATS, type EmulatorConfigType } from '@/shared/emulator-config/formats'
import { copyToClipboard } from '@/utils/copyToClipboard'

SyntaxHighlighter.registerLanguage('json', json)
SyntaxHighlighter.registerLanguage('ini', ini)

interface Props {
  file: {
    type: EmulatorConfigType
    filename: string
    content: string
  }
}

export function EmulatorConfigFile(props: Props) {
  const { resolvedTheme } = useTheme()
  const { filename, content } = props.file
  const format = EMULATOR_CONFIG_FORMATS[props.file.type]

  function saveFile() {
    const url = URL.createObjectURL(new Blob([content], { type: format.mimeType }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Configuration file saved')
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 font-medium break-all">{filename}</p>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            size="sm"
            icon={Copy}
            onClick={() => copyToClipboard(content, 'configuration')}
          >
            Copy
          </Button>
          <Button variant="secondary" size="sm" icon={Download} onClick={saveFile}>
            Save File
          </Button>
        </div>
      </div>
      <SyntaxHighlighter
        language={format.extension}
        style={resolvedTheme === 'dark' ? solarizedDarkAtom : solarizedlight}
        customStyle={{ margin: 0, padding: '1rem', borderRadius: '1.125rem', fontSize: '0.875rem' }}
        showLineNumbers
        wrapLines
        wrapLongLines
      >
        {content}
      </SyntaxHighlighter>
    </>
  )
}
