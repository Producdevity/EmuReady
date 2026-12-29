import { SignIn } from '@clerk/nextjs'
import { type Metadata } from 'next'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } }

export default function SignInPage() {
  return (
    <div className="page-width flex justify-center py-8 desk:py-16">
      <SignIn path="/sign-in" signUpUrl="/sign-up" />
    </div>
  )
}
