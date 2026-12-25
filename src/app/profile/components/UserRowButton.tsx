import { Button, type ButtonProps } from '@/components/ui'

interface Props extends Pick<ButtonProps, 'variant' | 'disabled' | 'onClick'> {
  label: string
  userName: string | null
}

export function UserRowButton(props: Props) {
  const { label, userName, ...buttonProps } = props

  return (
    <Button variant="secondary" size="sm" {...buttonProps}>
      {label} <span className="sr-only">{userName ?? 'this user'}</span>
    </Button>
  )
}
