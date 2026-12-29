import { useState } from 'react'
import { api } from '@/lib/api'
import { type RouterInput } from '@/types/trpc'
import { exportCsv } from '@/utils/export-csv'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel } from '@/utils/text'
import { type Entitlement } from './entitlement'

const HEADER = ['userId', 'userEmail', 'source', 'status', 'referenceId', 'grantedAt', 'revokedAt']
const PAGE_SIZE = 100
const MAX_PAGES = 50

type ListFilter = Omit<RouterInput['adminEntitlements']['list'], 'page' | 'limit'>

export function useExportEntitlements() {
  const utils = api.useUtils()
  const [isExporting, setIsExporting] = useState(false)

  async function exportEntitlements(filter: ListFilter) {
    setIsExporting(true)
    await runWithToast(async () => {
      const rows: Entitlement[] = []
      let pages = 1
      let total = 0
      for (let page = 1; page <= Math.min(pages, MAX_PAGES); page++) {
        const result = await utils.client.adminEntitlements.list.query({
          ...filter,
          page,
          limit: PAGE_SIZE,
        })
        rows.push(...result.items)
        ;({ pages, total } = result.pagination)
      }
      exportCsv({
        filename: 'entitlements.csv',
        header: HEADER,
        rows: rows.map((row) => [
          row.user.id,
          row.user.email,
          row.source,
          row.status,
          row.referenceId,
          row.grantedAt,
          row.revokedAt,
        ]),
      })
      return rows.length < total
        ? `The first ${rows.length} of ${total} entitlements exported`
        : `${formatCountLabel('entitlement', rows.length)} exported`
    }, 'Failed to export the entitlements')
    setIsExporting(false)
  }

  return { exportEntitlements, isExporting }
}
