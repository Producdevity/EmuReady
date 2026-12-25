import { type z } from 'zod'
import { type DeleteReportSchema } from '@/features/reports/delete/shared/report-delete.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'
import { ms } from '@/utils/time'

const UNDO_DURATION_MS = ms.seconds(10)

interface DeleteOptions {
  canUndo: boolean
}

/** Every action reports its own outcome and resolves to whether it worked. */
export function useReportDeletion(reportType: ListingType) {
  const utils = api.useUtils()
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const cache = reportType === 'handheld' ? utils.listings : utils.pcListings
  // A mutation stays pending until its onSuccess settles, so its buttons wait for fresh lists.
  const deleteMutation = router.delete.useMutation({
    onSuccess: (_result, input) => refresh(input.id, 'none'),
  })
  const restoreMutation = router.restore.useMutation({
    onSuccess: (_result, input) => refresh(input.id, 'active'),
  })
  const eraseMutation = router.erase.useMutation({
    onSuccess: (_result, input) => refresh(input.id, 'none'),
  })

  function refreshLists() {
    return Promise.all([
      cache.get.invalidate(),
      cache.getAll.invalidate(),
      cache.stats.invalidate(),
      utils.gameReports.invalidate(),
      utils.reportHistory.invalidate(),
    ])
  }

  function refreshReport(id: string, refetchType: 'active' | 'none') {
    return cache.byId.invalidate({ id }, { refetchType })
  }

  function refresh(id: string, refetchType: 'active' | 'none') {
    return Promise.all([refreshLists(), refreshReport(id, refetchType)])
  }

  async function attempt(action: () => Promise<unknown>, failure: string): Promise<boolean> {
    try {
      await action()
      return true
    } catch (error) {
      toast.error(`${failure}: ${getErrorMessage(error)}`)
      return false
    }
  }

  async function restore(id: string): Promise<boolean> {
    const isRestored = await attempt(
      () => restoreMutation.mutateAsync({ id }),
      'Failed to restore the Compatibility Report',
    )
    if (isRestored) toast.success('Compatibility Report restored')
    return isRestored
  }

  async function remove(
    input: z.input<typeof DeleteReportSchema>,
    options: DeleteOptions,
  ): Promise<boolean> {
    const isDeleted = await attempt(
      () => deleteMutation.mutateAsync(input),
      'Failed to delete the Compatibility Report',
    )
    if (!isDeleted) return false
    if (options.canUndo) {
      toast.success('Compatibility Report deleted', {
        duration: UNDO_DURATION_MS,
        action: { label: 'Undo', onClick: () => void restore(input.id) },
      })
    } else {
      toast.success('Compatibility Report deleted')
    }
    return true
  }

  async function erase(id: string): Promise<boolean> {
    const isErased = await attempt(
      () => eraseMutation.mutateAsync({ id }),
      'Failed to erase the Compatibility Report',
    )
    if (isErased) toast.success('Compatibility Report erased')
    return isErased
  }

  return {
    remove,
    restore,
    erase,
    isDeleting: deleteMutation.isPending,
    isRestoring: restoreMutation.isPending,
    isErasing: eraseMutation.isPending,
  }
}
