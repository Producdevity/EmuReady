/** What the page hands to the form of the open entry. */
export interface CatalogFormControl<TEntry> {
  /** Undefined while a new entry is added. */
  entry: TEntry | undefined
  /** Whether the form has unsaved changes. */
  setHasChanges: (hasChanges: boolean) => void
  onSaved: (id: string) => Promise<void>
  onCancel: () => void
  onDelete: () => void
  /** An entry in use cannot be deleted. */
  isInUse: boolean
}
