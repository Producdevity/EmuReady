export interface CatalogFormControl<TEntry> {
  entry: TEntry | undefined
  setHasChanges: (hasChanges: boolean) => void
  onSaved: (id: string) => Promise<void>
  onCancel: () => void
  onDelete: () => void
  isInUse: boolean
}
