import { SignInButton } from '@clerk/nextjs'
import { type ReactNode } from 'react'
import { Button, Card } from '@/components/ui'

interface Props {
  title: string
  detail: string
  /** Shown next to the sign in button. */
  children?: ReactNode
}

/** Takes the place of a page about the visitor's own account. */
export function SignedOutPage(props: Props) {
  return (
    <div className="page-width py-6 desk:py-10">
      <h1 className="text-title">{props.title}</h1>
      <Card className="mt-6">
        <p className="text-lg font-semibold">{props.detail}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <SignInButton mode="modal">
            <Button>Sign in</Button>
          </SignInButton>
          {props.children}
        </div>
      </Card>
    </div>
  )
}
