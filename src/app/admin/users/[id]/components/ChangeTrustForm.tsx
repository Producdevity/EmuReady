import { useState } from 'react'
import { Button, Card, FormField, Input, LockableFieldset } from '@/components/ui'
import { api } from '@/lib/api'
import { runWithToast } from '@/utils/runWithToast'

const STEPS = [-10, -1, 1, 10]
const MAX_CHANGE = 1000
const MAX_REASON_LENGTH = 500

const withSign = (points: number) => (points > 0 ? `+${points}` : String(points))

interface Props {
  user: { id: string; name: string }
}

export function ChangeTrustForm(props: Props) {
  const { user } = props
  const utils = api.useUtils()
  const adjust = api.trust.adjustTrustScore.useMutation()
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const points = value.trim() ? Number(value) : 0
  const isValid = Number.isInteger(points) && Math.abs(points) <= MAX_CHANGE

  async function changeTrust() {
    const succeeded = await runWithToast(async () => {
      await adjust.mutateAsync({ userId: user.id, adjustment: points, reason: reason.trim() })
      return `Trust of ${user.name} changed by ${withSign(points)}`
    }, 'Failed to change the trust')
    if (!succeeded) return
    setValue('')
    setReason('')
    await Promise.all([utils.users.invalidate(), utils.trust.invalidate()])
  }

  return (
    <Card>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void changeTrust()
        }}
      >
        <LockableFieldset isLocked={adjust.isPending} className="min-w-0 space-y-4">
          <legend className="font-semibold">Change trust</legend>
          <div className="flex flex-wrap items-start gap-2.5">
            {STEPS.map((step) => (
              <Button
                key={step}
                variant={points === step ? 'primary' : 'secondary'}
                aria-pressed={points === step}
                onClick={() => setValue(String(step))}
              >
                {withSign(step)}
              </Button>
            ))}
            <div className="w-36">
              <Input
                type="number"
                aria-label="Points, negative to take trust away"
                placeholder="Other"
                min={-MAX_CHANGE}
                max={MAX_CHANGE}
                step={1}
                value={value}
                onChange={(event) => setValue(event.target.value)}
              />
            </div>
          </div>
          {!isValid && (
            <p role="alert" className="text-sm text-danger">
              Enter a whole number from -1,000 to 1,000.
            </p>
          )}
          <FormField label="Reason" hint="Kept in the audit log." isRequired>
            {(field) => (
              <Input
                {...field}
                maxLength={MAX_REASON_LENGTH}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
          </FormField>
          <Button
            type="submit"
            isLoading={adjust.isPending}
            disabled={!isValid || points === 0 || !reason.trim()}
          >
            {isValid && points !== 0 ? `Change trust by ${withSign(points)}` : 'Change trust'}
          </Button>
        </LockableFieldset>
      </form>
    </Card>
  )
}
