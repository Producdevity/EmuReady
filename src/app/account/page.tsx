import { redirect } from 'next/navigation'

export default function AccountPage() {
  redirect('/profile?tab=account')
}
