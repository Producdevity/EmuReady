'use client'

import { Loader2, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import { type ConfigImport } from './useConfigImport'

interface Props {
  configImport: ConfigImport
}

export function ConfigImportField(props: Props) {
  const configImport = props.configImport
  if (!configImport.fileExtension) return null

  return (
    <div>
      <label
        htmlFor="emulator-config-upload"
        className={cn(
          'group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-emerald-400/60 bg-emerald-500/10 p-6 text-center transition focus-within:ring-2 focus-within:ring-emerald-400 hover:border-emerald-400 hover:bg-emerald-500/15 sm:flex-row sm:gap-4 sm:text-left',
          configImport.isImporting && 'cursor-progress opacity-80',
        )}
      >
        <input
          id="emulator-config-upload"
          type="file"
          accept={configImport.fileExtension}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={(event) => void configImport.upload(event)}
        />
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg transition-transform duration-200 group-hover:scale-105">
          {configImport.isImporting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Upload className="h-5 w-5" />
          )}
        </div>
        <div className="mt-4 sm:mt-0 sm:text-left">
          <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-200">
            Import {configImport.emulatorName} config ({configImport.fileExtension})
          </p>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
            We&apos;ll auto-fill matching fields from your {configImport.emulatorName} configuration
            file.
          </p>
        </div>
      </label>
      {configImport.error && (
        <p className="mt-2 text-sm text-red-500 dark:text-red-400">{configImport.error}</p>
      )}
      {configImport.summary && (
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
          Filled {formatCountLabel('field', configImport.summary.filled)}.
          {configImport.summary.missing.length > 0 && (
            <> Missing: {configImport.summary.missing.join(', ')}.</>
          )}
        </p>
      )}
    </div>
  )
}
