import { NotFoundNotice } from '@/components/NotFoundNotice'

export default function UserNotFound() {
  return (
    <NotFoundNotice
      title="User not found"
      detail="The account was deleted, or the address is wrong."
    />
  )
}
