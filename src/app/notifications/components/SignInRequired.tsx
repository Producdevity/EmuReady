import { SignInButton } from '@clerk/nextjs'
import { Bell } from 'lucide-react'

export function SignInRequired() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center justify-center py-16">
        <div className="text-center max-w-md">
          <Bell className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Notifications</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2 mb-6">
            Sign in to view and manage your notifications.
          </p>
          <SignInButton mode="modal">
            <button
              type="button"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              Sign in
            </button>
          </SignInButton>
        </div>
      </div>
    </div>
  )
}
