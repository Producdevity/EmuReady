export const USAGE_ROW_STYLES = {
  client: { indent: 'pl-4 desk:pl-5', label: 'font-semibold wrap-anywhere' },
  listedEndpoint: { indent: 'pl-4 desk:pl-5', label: 'font-mono text-sm wrap-anywhere' },
  endpoint: { indent: 'pl-7 sm:pl-12', label: 'font-mono text-sm wrap-anywhere' },
  endpointClient: { indent: 'pl-7 sm:pl-12', label: 'wrap-anywhere' },
  version: { indent: 'pl-12 sm:pl-20', label: 'font-mono text-sm wrap-anywhere text-soft' },
} as const

export type UsageLevel = keyof typeof USAGE_ROW_STYLES
