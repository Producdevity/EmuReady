import { type z } from 'zod'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'
import { ms } from '@/utils/time'
import { type DeleteReportSchema } from '../shared/report-delete.schemas'

const UNDO_DURATION_MS = ms.seconds(10)

interface DeleteOptions {
  canUndo: boolean
}

/** Every action reports its own outcome and resolves to whether it worked. */
export function useReportDeletion(reportType: ListingType) {
  const utils = api.useUtils()
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const deleteMutation = router.delete.useMutation()
  const restoreMutation = router.restore.useMutation()
  const eraseMutation = router.erase.useMutation()

  function refreshLists() {
    const lists =
      reportType === 'handheld'
        ? [utils.listings.get, utils.listings.getAllListings, utils.listings.stats]
        : [utils.pcListings.get, utils.pcListings.getAll, utils.pcListings.stats]
    return Promise.all([...lists.map((list) => list.invalidate()), utils.gameReports.invalidate()])
  }

  function refreshReport(id: string, refetchType: 'active' | 'none') {
    const byId = reportType === 'handheld' ? utils.listings.byId : utils.pcListings.byId
    return byId.invalidate({ id }, { refetchType })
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
    const isRestored = await attempt(async () => {
      await restoreMutation.mutateAsync({ id })
      await Promise.all([refreshLists(), refreshReport(id, 'active')])
    }, 'Failed to restore the Compatibility Report')
    if (isRestored) toast.success('Compatibility Report restored')
    return isRestored
  }

  async function remove(
    input: z.input<typeof DeleteReportSchema>,
    options: DeleteOptions,
  ): Promise<boolean> {
    const isDeleted = await attempt(async () => {
      await deleteMutation.mutateAsync(input)
      await Promise.all([refreshLists(), refreshReport(input.id, 'none')])
    }, 'Failed to delete the Compatibility Report')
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
    const isErased = await attempt(async () => {
      await eraseMutation.mutateAsync({ id })
      await Promise.all([refreshLists(), refreshReport(id, 'none')])
    }, 'Failed to erase the Compatibility Report')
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
