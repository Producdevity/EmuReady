import { useConfirmDialog } from '@/components/ui'

/** Asks before erasing, because nothing can bring an erased report back. */
export function useEraseReport(erase: (id: string) => Promise<boolean>) {
  const confirm = useConfirmDialog()

  return async (id: string): Promise<boolean> => {
    const confirmed = await confirm({
      title: 'Erase Compatibility Report',
      description:
        "This permanently deletes the report with its comments and votes. You can't undo this.",
      confirmText: 'Erase',
      confirmVariant: 'destructive',
    })
    return confirmed && erase(id)
  }
}
