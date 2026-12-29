import { SignInButton, SignUpButton } from '@clerk/nextjs'
import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui'
import { useThemeSwitch } from '@/hooks/useThemeSwitch'

/** Works before Clerk has loaded: Clerk keeps the click until then. */
export function VisitorButtons() {
  const theme = useThemeSwitch()

  return (
    <>
      <Button
        variant="secondary"
        size="icon"
        className="max-desk:hidden"
        aria-label={theme.label}
        title={theme.label}
        onClick={theme.switchTheme}
      >
        <Moon aria-hidden className="dark:hidden" />
        <Sun aria-hidden className="hidden dark:block" />
      </Button>
      <SignInButton>
        <Button variant="secondary">Sign in</Button>
      </SignInButton>
      <SignUpButton>
        <Button className="max-desk:hidden">Sign up</Button>
      </SignUpButton>
    </>
  )
}
