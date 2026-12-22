export const USAGE_ROW_STYLES = {
  client: {
    row: '',
    indent: 'pl-4',
    label: 'text-sm font-medium text-gray-900 dark:text-gray-100',
  },
  listedEndpoint: {
    row: '',
    indent: 'pl-4',
    label: 'font-mono text-xs wrap-anywhere text-gray-900 dark:text-gray-100',
  },
  endpoint: {
    row: 'bg-gray-50 dark:bg-gray-900/40',
    indent: 'pl-6 sm:pl-10',
    label: 'font-mono text-xs wrap-anywhere text-gray-700 dark:text-gray-300',
  },
  endpointClient: {
    row: 'bg-gray-50 dark:bg-gray-900/40',
    indent: 'pl-6 sm:pl-10',
    label: 'text-sm text-gray-700 dark:text-gray-300',
  },
  version: {
    row: 'bg-gray-100 dark:bg-gray-900/70',
    indent: 'pl-14 sm:pl-22',
    label: 'font-mono text-xs wrap-anywhere text-gray-600 dark:text-gray-400',
  },
} as const

export type UsageLevel = keyof typeof USAGE_ROW_STYLES
