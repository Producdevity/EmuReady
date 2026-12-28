import { QuotaForm } from './QuotaForm'
import { type AdminApiKeyRow } from './types'

export interface QuotaFormState {
  id: string
  monthlyQuota?: number
  weeklyQuota?: number
  burstQuota?: number
  expiresAt?: string | null
}

export interface Props {
  keyId: string
  keys: Pick<
    AdminApiKeyRow,
    'id' | 'name' | 'monthlyQuota' | 'weeklyQuota' | 'burstQuota' | 'expiresAt'
  >[]
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (state: QuotaFormState) => Promise<boolean>
}

export function AdminQuotaDialog(props: Props) {
  const apiKey = props.keys.find((item) => item.id === props.keyId)
  if (!apiKey) return null
  return (
    <QuotaForm
      key={apiKey.id}
      apiKey={apiKey}
      isSubmitting={props.isSubmitting}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  )
}
