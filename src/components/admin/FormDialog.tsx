import { type ComponentProps, type ReactNode } from 'react'
import { Button, type ButtonProps, Modal } from '@/components/ui'

interface Props extends Pick<ComponentProps<typeof Modal>, 'title' | 'description' | 'size'> {
  onClose: () => void
  onSubmit: () => void
  submitLabel: string
  cancelLabel?: string
  submitVariant?: ButtonProps['variant']
  isSaving?: boolean
  isSubmitDisabled?: boolean
  /** Why the last attempt failed. */
  error?: string
  children?: ReactNode
}

/** Mount it only while it is open, so every use starts with fresh fields. */
export function FormDialog(props: Props) {
  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={props.title}
      description={props.description}
      size={props.size ?? 'lg'}
      isBusy={props.isSaving}
      closeOnBackdropClick={false}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          props.onSubmit()
        }}
      >
        <fieldset disabled={props.isSaving} className="min-w-0 space-y-5">
          {props.children}
          {props.error && (
            <p role="alert" className="text-danger">
              {props.error}
            </p>
          )}
          <div className="sticky -bottom-4 -mx-4 -mb-4 flex justify-end gap-3 border-t bg-surface px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
            <Button variant="secondary" onClick={props.onClose}>
              {props.cancelLabel ?? 'Cancel'}
            </Button>
            <Button
              type="submit"
              variant={props.submitVariant}
              isLoading={props.isSaving}
              disabled={props.isSubmitDisabled}
            >
              {props.submitLabel}
            </Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}
