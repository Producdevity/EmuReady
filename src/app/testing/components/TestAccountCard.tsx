import { useAuth } from '@clerk/nextjs'
import { isClerkAPIResponseError } from '@clerk/nextjs/errors'
import { useSignIn } from '@clerk/nextjs/legacy'
import { AlertCircle, Copy, LogIn, User } from 'lucide-react'
import { useState } from 'react'
import { Button, Card } from '@/components/ui'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import { copyToClipboard } from '@/utils/copyToClipboard'
import { type TestAccount, type TestRole } from '../testScenarios'

interface CredentialProps {
  label: string
  value: string
}

function Credential(props: CredentialProps) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-600 dark:text-gray-400">{props.label}</p>
      <div className="flex items-center gap-2">
        <code className="flex-1 rounded border border-gray-200 bg-white px-4 py-2 font-mono dark:border-gray-700 dark:bg-gray-800">
          {props.value}
        </code>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Copy ${props.label.toLowerCase()}`}
          onClick={() => copyToClipboard(props.value, props.label)}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

interface Props {
  role: TestRole
  account: TestAccount
}

export function TestAccountCard(props: Props) {
  const { signOut, isSignedIn } = useAuth()
  const { signIn, setActive } = useSignIn()
  const [isSigningIn, setIsSigningIn] = useState(false)
  const roleLabel = props.role.name.split(' - ')[0]

  async function handleQuickSignIn() {
    if (!signIn) {
      toast.error('Sign in not available')
      return
    }

    setIsSigningIn(true)
    try {
      if (isSignedIn) await signOut()

      const result = await signIn.create({
        identifier: props.account.email,
        password: props.account.password,
      })
      if (result.status !== 'complete') {
        toast.error('This account needs another sign-in step. Please use the sign-in page.')
        return
      }

      await setActive({ session: result.createdSessionId })
      toast.success(`Signed in as ${props.account.email}!`)
    } catch (error) {
      console.error('Sign in error:', error)
      toast.error(
        isClerkAPIResponseError(error) && error.errors[0]
          ? error.errors[0].message
          : 'Failed to sign in. Please use the sign-in page.',
      )
    } finally {
      setIsSigningIn(false)
    }
  }

  return (
    <>
      <Card className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 p-6 dark:from-blue-950/20 dark:to-indigo-950/20">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <User className="h-5 w-5" aria-hidden="true" />
            <span>{props.role.name} Login Details</span>
          </h2>
          <div
            className={cn(
              'rounded-full px-3 py-1 text-sm font-medium text-white',
              props.role.color,
            )}
          >
            {props.account.role} Role
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Credential label="Email" value={props.account.email} />
          <Credential label="Password" value={props.account.password} />
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-4">
            <Button
              variant="primary"
              icon={LogIn}
              onClick={handleQuickSignIn}
              isLoading={isSigningIn}
              className="flex-1"
            >
              {`Quick Sign In as ${roleLabel}`}
            </Button>
            {isSignedIn && (
              <Button variant="outline" onClick={() => signOut()} className="flex-1">
                Sign Out Current Session
              </Button>
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            <strong>Manual Sign In:</strong>{' '}
            <a
              href="/sign-in"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              Open Sign In Page
            </a>
          </p>
        </div>
      </Card>

      <Card className="mb-4 border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/20">
        <p className="flex items-start gap-2 text-sm">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-600" aria-hidden="true" />
          <span>
            <strong>Quick Sign In</strong> switches to this test account and keeps this page open.
            Sign out when you are done.
          </span>
        </p>
      </Card>
    </>
  )
}
