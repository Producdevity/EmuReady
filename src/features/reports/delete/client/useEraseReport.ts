import { useConfirmDialog } from '@/components/ui'

/** Asks before erasing, because nothing can bring an erased report back. */
export function useEraseReport(erase: (id: string) => Promise<boolean>) {
  const confirm = useConfirmDialog()

  return async (id: string): Promise<boolean> => {
    const confirmed = await confirm({
      title: 'Erase Compatibility Report',
      description:
        'The report, its comments and its votes are gone for good. Nobody can bring them back.',
      confirmText: 'Erase',
      confirmVariant: 'destructive',
    })
    return confirmed && erase(id)
  }
}
