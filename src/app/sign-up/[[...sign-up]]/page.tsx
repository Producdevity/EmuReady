import { SignUp } from '@clerk/nextjs'
import { type Metadata } from 'next'

export const metadata: Metadata = { title: 'Sign up', robots: { index: false } }

export default function SignUpPage() {
  return (
    <div className="page-width flex justify-center py-8 desk:py-16">
      <SignUp path="/sign-up" signInUrl="/sign-in" />
    </div>
  )
}
