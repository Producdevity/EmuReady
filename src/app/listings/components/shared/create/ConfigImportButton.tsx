'use client'

import { Upload } from 'lucide-react'
import { LoadingIcon } from '@/components/icons/LoadingIcon'
import { buttonVariants } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { type ConfigImport } from './useConfigImport'

interface Props {
  configImport: ConfigImport
}

export function ConfigImportButton(props: Props) {
  const { fileExtension, isImporting, upload } = props.configImport
  if (!fileExtension) return null

  return (
    <label
      className={cn(
        buttonVariants({ variant: 'secondary', size: 'sm' }),
        'relative has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent has-disabled:opacity-50',
      )}
    >
      <input
        type="file"
        accept={fileExtension}
        className="sr-only"
        onChange={(event) => void upload(event)}
      />
      {isImporting ? <LoadingIcon /> : <Upload aria-hidden />}
      Import file
    </label>
  )
}
