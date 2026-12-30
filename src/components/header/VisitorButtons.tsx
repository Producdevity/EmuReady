import { SignInButton, SignUpButton } from '@clerk/nextjs'
import { Button } from '@/components/ui'

/** Works before Clerk has loaded: Clerk keeps the click until then. */
export function VisitorButtons() {
  return (
    <>
      <SignInButton>
        <Button variant="ghost">Sign in</Button>
      </SignInButton>
      <SignUpButton>
        <Button variant="secondary" className="max-desk:hidden">
          Sign up
        </Button>
      </SignUpButton>
    </>
  )
}
