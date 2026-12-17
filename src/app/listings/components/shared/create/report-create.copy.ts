import { type ReportType } from '@/lib/analytics'

export const REPORT_CREATE_COPY: Record<
  ReportType,
  { label: string; title: string; reportHref: (id: string) => string }
> = {
  handheld: {
    label: 'Handheld Report',
    title: 'Create a Handheld Compatibility Report',
    reportHref: (id) => `/listings/${id}`,
  },
  pc: {
    label: 'PC Report',
    title: 'Create a PC Compatibility Report',
    reportHref: (id) => `/pc-listings/${id}`,
  },
}
