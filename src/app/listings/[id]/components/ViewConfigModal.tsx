'use client'

import { Copy, Download, Check } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useState } from 'react'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash'
import ini from 'react-syntax-highlighter/dist/esm/languages/prism/ini'
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript'
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json'
import xml from 'react-syntax-highlighter/dist/esm/languages/prism/xml-doc'
import { solarizedDarkAtom, solarizedlight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Button, Modal } from '@/components/ui'
import toast from '@/lib/toast'
import { ConfigTypeUtils, type EmulatorConfigType } from '@/server/utils/emulator-config/constants'
import { getConfigDisplayName } from '@/server/utils/emulator-config/emulator-detector'

// Register only the languages we need
SyntaxHighlighter.registerLanguage('json', json)
SyntaxHighlighter.registerLanguage('javascript', javascript)
SyntaxHighlighter.registerLanguage('xml', xml)
SyntaxHighlighter.registerLanguage('bash', bash)
SyntaxHighlighter.registerLanguage('ini', ini)

interface Props {
  onClose: () => void
  configData: {
    type: EmulatorConfigType
    filename: string
    content: string
    listing: {
      id: string
      game: string
      system: string
      emulator: string
    }
  }
}

function ViewConfigModal(props: Props) {
  const { resolvedTheme } = useTheme()
  const [copied, setCopied] = useState(false)

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(props.configData.content)
      setCopied(true)
      toast.success('Configuration copied to clipboard')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Failed to copy to clipboard')
    }
  }

  const handleSaveFile = () => {
    try {
      const blob = new Blob([props.configData.content], {
        type: ConfigTypeUtils.getMimeType(props.configData.type),
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = props.configData.filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('Configuration file saved')
    } catch {
      toast.error('Failed to save file')
    }
  }

  const { listing } = props.configData

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={getConfigDisplayName(props.configData.type)}
      description={`${listing.game} on ${listing.emulator} (${listing.system})`}
      size="4xl"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm font-medium break-all text-gray-700 dark:text-gray-300">
          {props.configData.filename}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={copied ? Check : Copy}
            onClick={handleCopyToClipboard}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button variant="outline" size="sm" icon={Download} onClick={handleSaveFile}>
            Save File
          </Button>
        </div>
      </div>
      <SyntaxHighlighter
        language={ConfigTypeUtils.getSyntaxLanguage(props.configData.type)}
        style={resolvedTheme === 'dark' ? solarizedDarkAtom : solarizedlight}
        customStyle={{ margin: 0, padding: '1rem', borderRadius: '0.5rem', fontSize: '0.875rem' }}
        showLineNumbers
        wrapLines
        wrapLongLines
      >
        {props.configData.content}
      </SyntaxHighlighter>
    </Modal>
  )
}

export default ViewConfigModal
