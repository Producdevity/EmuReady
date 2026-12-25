import { SignInButton, SignUpButton } from '@clerk/nextjs'
import { Button, Card } from '@/components/ui'

interface Props {
  title: string
  detail: string
}

/** Takes the place of a page that needs an account. */
export function SignInPrompt(props: Props) {
  return (
    <div className="page-width py-16">
      <Card className="mx-auto max-w-lg text-center">
        <h1 className="text-section">{props.title}</h1>
        <p className="mt-1 text-soft">{props.detail}</p>
        <div className="mt-5 flex justify-center gap-3">
          <SignInButton mode="modal">
            <Button>Sign in</Button>
          </SignInButton>
          <SignUpButton mode="modal">
            <Button variant="secondary">Sign up</Button>
          </SignUpButton>
        </div>
      </Card>
    </div>
  )
}
