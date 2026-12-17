'use client'

import { useAuth, useUser } from '@clerk/nextjs'
import {
  CheckCircle2,
  Circle,
  Download,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Shield,
} from 'lucide-react'
import { useId, useState } from 'react'
import { type z } from 'zod'
import { Button, Card, Input, LoadingSpinner, TextArea, useConfirmDialog } from '@/components/ui'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import useMounted from '@/hooks/useMounted'
import { cn } from '@/lib/utils'
import { TestingSessionSchema, type TestResultSchema } from '@/schemas/testing'
import { TestAccountCard } from './components/TestAccountCard'
import { testScenarios, testAccounts } from './testScenarios'

type TestResult = z.infer<typeof TestResultSchema>
type TestingSession = z.infer<typeof TestingSessionSchema>
const initialSession = TestingSessionSchema.parse({})
const localHosts = ['localhost', '127.0.0.1']
const allowedHosts = [...localHosts, 'staging.emuready.com', 'dev.emuready.com']

export default function TestingPage() {
  const testerNameInputId = useId()
  const testingDateInputId = useId()
  const [today] = useState(() => new Date().toLocaleDateString())
  const [session, setSession] = useLocalStorage(
    'emuready-test-results',
    initialSession,
    TestingSessionSchema,
  )
  const { testerName, selectedRole, results: testResults } = session
  const expandedCategories = new Set(session.expandedCategories)
  const isMounted = useMounted()
  const isAllowed = isMounted && allowedHosts.includes(window.location.hostname)
  const confirm = useConfirmDialog()
  const { signOut, isSignedIn } = useAuth()
  const { user } = useUser()

  function updateSession(
    update: Partial<TestingSession> | ((current: TestingSession) => Partial<TestingSession>),
  ) {
    const lastSaved = new Date().toISOString()
    try {
      setSession((current) => ({
        ...current,
        ...(typeof update === 'function' ? update(current) : update),
        lastSaved,
      }))
    } catch (error) {
      console.error('Failed to save test checklist:', error)
    }
  }

  function toggleCategory(categoryId: string) {
    updateSession((current) => ({
      expandedCategories: current.expandedCategories.includes(categoryId)
        ? current.expandedCategories.filter((id) => id !== categoryId)
        : [...current.expandedCategories, categoryId],
    }))
  }

  function updateTestResult(
    roleId: string,
    categoryId: string,
    scenarioId: string,
    result: TestResult,
  ) {
    updateSession((current) => ({
      results: {
        ...current.results,
        [roleId]: {
          ...current.results[roleId],
          [categoryId]: {
            ...current.results[roleId]?.[categoryId],
            [scenarioId]: result,
          },
        },
      },
    }))
  }

  const getProgress = () => {
    let total = 0
    let checked = 0

    testScenarios.forEach((role) => {
      role.categories.forEach((category) => {
        category.scenarios.forEach((scenario) => {
          total++
          if (testResults[role.id]?.[category.id]?.[scenario.id]?.checked) {
            checked++
          }
        })
      })
    })

    return {
      total,
      checked,
      percentage: total > 0 ? Math.round((checked / total) * 100) : 0,
    }
  }

  const getRoleProgress = (roleId: string) => {
    let total = 0
    let checked = 0

    const role = testScenarios.find((r) => r.id === roleId)
    if (!role) return { total: 0, checked: 0, percentage: 0 }

    role.categories.forEach((category) => {
      category.scenarios.forEach((scenario) => {
        total++
        if (testResults[roleId]?.[category.id]?.[scenario.id]?.checked) {
          checked++
        }
      })
    })

    return {
      total,
      checked,
      percentage: total > 0 ? Math.round((checked / total) * 100) : 0,
    }
  }

  const exportAsMarkdown = () => {
    const progress = getProgress()
    let markdown = `# EmuReady Testing Results\n\n`
    markdown += `**Tester:** ${testerName || 'Anonymous'}\n`
    markdown += `**Date:** ${new Date().toLocaleString()}\n`
    markdown += `**Progress:** ${progress.checked}/${progress.total} (${progress.percentage}%)\n`
    markdown += `**Staging URL:** https://staging.emuready.com\n\n`

    testScenarios.forEach((role) => {
      markdown += `## ${role.name}\n\n`

      role.categories.forEach((category) => {
        const categoryHasResults = category.scenarios.some(
          (s) =>
            testResults[role.id]?.[category.id]?.[s.id]?.checked ||
            testResults[role.id]?.[category.id]?.[s.id]?.notes,
        )

        if (!categoryHasResults) return

        markdown += `### ${category.name}\n\n`

        category.scenarios.forEach((scenario) => {
          const result = testResults[role.id]?.[category.id]?.[scenario.id]
          if (result?.checked || result?.notes) {
            markdown += `- [${result?.checked ? 'x' : ' '}] ${scenario.description}\n`
            if (result?.notes) {
              markdown += `  - **Notes:** ${result.notes}\n`
            }
          }
        })
        markdown += '\n'
      })
    })

    // Add general notes section
    markdown += `## Issues and Observations\n\n`
    testScenarios.forEach((role) => {
      role.categories.forEach((category) => {
        category.scenarios.forEach((scenario) => {
          const result = testResults[role.id]?.[category.id]?.[scenario.id]
          if (result?.notes && !result.checked) {
            markdown += `- **${role.name} - ${scenario.description}:** ${result.notes}\n`
          }
        })
      })
    })

    // Download the file
    const blob = new Blob([markdown], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `emuready-test-results-${new Date().toISOString().split('T')[0]}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function clearAll() {
    const confirmed = await confirm({
      title: 'Clear all test results?',
      description: 'This cannot be undone.',
      confirmText: 'Clear Results',
      confirmVariant: 'destructive',
    })
    if (confirmed) updateSession({ results: {}, testerName: '' })
  }

  const progress = getProgress()
  const currentRole = testScenarios.find((r) => r.id === selectedRole)
  const hasTestAccount =
    selectedRole === 'user' || (isMounted && localHosts.includes(window.location.hostname))
  const currentAccount = hasTestAccount ? testAccounts[selectedRole] : undefined

  // Show loading while checking environment
  if (!isMounted) {
    return <LoadingSpinner size="lg" text="Checking environment..." />
  }

  // Block access on production
  if (!isAllowed) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-2xl text-center">
        <Card className="p-8">
          <Shield className="w-16 h-16 mx-auto mb-4 text-red-500" />
          <h1 className="text-2xl font-bold mb-4">Access Denied</h1>
          <p className="text-gray-600 dark:text-gray-400">
            This testing page is only available on staging and development environments.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-3xl font-bold">EmuReady Test Checklist</h1>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {typeof window !== 'undefined' && window.location.hostname}
            </span>
          </div>
        </div>

        {isSignedIn && user && (
          <Card className="p-4 mb-4 bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium">
                  Currently signed in as: <strong>{user.emailAddresses[0]?.emailAddress}</strong>
                </span>
              </div>
              <Button size="sm" variant="outline" onClick={() => signOut()}>
                Sign Out
              </Button>
            </div>
          </Card>
        )}

        <Card className="p-6 mb-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label htmlFor={testerNameInputId} className="block text-sm font-medium mb-2">
                Tester Name
              </label>
              <Input
                id={testerNameInputId}
                value={testerName}
                onChange={(e) => updateSession({ testerName: e.target.value })}
                placeholder="Enter your name"
              />
            </div>
            <div>
              <label htmlFor={testingDateInputId} className="block text-sm font-medium mb-2">
                Testing Date
              </label>
              <Input id={testingDateInputId} value={today} disabled />
            </div>
            <dl>
              <dt className="block text-sm font-medium mb-2">Overall Progress</dt>
              <dd className="text-2xl font-bold">{progress.percentage}%</dd>
              <dd className="text-sm text-gray-600 dark:text-gray-400">
                {progress.checked} of {progress.total} tests
              </dd>
            </dl>
          </div>

          <div className="flex gap-2 mt-4">
            <Button icon={Download} onClick={exportAsMarkdown} variant="primary">
              Export All Results
            </Button>
            <Button onClick={clearAll} variant="destructive">
              Clear All Progress
            </Button>
          </div>
        </Card>

        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            {testScenarios.map((role) => {
              const roleProgress = getRoleProgress(role.id)
              return (
                <button
                  key={role.id}
                  onClick={() => updateSession({ selectedRole: role.id })}
                  className={cn(
                    selectedRole === role.id
                      ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300',
                    'whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center gap-2',
                  )}
                >
                  <role.icon className="h-4 w-4" aria-hidden="true" />
                  <span>{role.name.split(' - ')[0]}</span>
                  {roleProgress.percentage > 0 && (
                    <span className="ml-2 text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                      {roleProgress.percentage}%
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      {currentRole && (
        <div>
          {currentAccount ? (
            <TestAccountCard key={currentRole.id} role={currentRole} account={currentAccount} />
          ) : (
            <Card className="p-4 mb-6 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
              <p className="text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                There is no shared test account for this role. Sign in with your own account and ask
                an administrator for the role.
              </p>
            </Card>
          )}

          {currentRole.note && (
            <Card className="p-4 mb-6 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
              <p className="text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                {currentRole.note}
              </p>
            </Card>
          )}

          <div className="space-y-4">
            {currentRole.categories.map((category) => (
              <Card key={category.id} className="overflow-hidden">
                <h3 className="font-semibold">
                  <button
                    type="button"
                    aria-expanded={expandedCategories.has(`${selectedRole}-${category.id}`)}
                    className="p-4 w-full text-left cursor-pointer flex items-center justify-between bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800"
                    onClick={() => toggleCategory(`${selectedRole}-${category.id}`)}
                  >
                    <span className="flex items-center gap-2">
                      {expandedCategories.has(`${selectedRole}-${category.id}`) ? (
                        <ChevronDown className="w-5 h-5" />
                      ) : (
                        <ChevronRight className="w-5 h-5" />
                      )}
                      <span>{category.name}</span>
                    </span>
                    <span className="text-sm font-normal text-gray-500">
                      {
                        category.scenarios.filter(
                          (s) => testResults[selectedRole]?.[category.id]?.[s.id]?.checked,
                        ).length
                      }{' '}
                      / {category.scenarios.length}
                    </span>
                  </button>
                </h3>

                {expandedCategories.has(`${selectedRole}-${category.id}`) && (
                  <div className="p-4 space-y-3">
                    {category.scenarios.map((scenario) => {
                      const result = testResults[selectedRole]?.[category.id]?.[scenario.id] || {
                        checked: false,
                      }
                      const hasNotes = !!result.notes

                      return (
                        <div
                          key={scenario.id}
                          className="border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-900/50 transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <button
                              onClick={() =>
                                updateTestResult(selectedRole, category.id, scenario.id, {
                                  ...result,
                                  checked: !result.checked,
                                })
                              }
                              className="mt-0.5"
                            >
                              {result.checked ? (
                                <CheckCircle2 className="w-6 h-6 text-green-600" />
                              ) : (
                                <Circle className="w-6 h-6 text-gray-400 hover:text-gray-600" />
                              )}
                            </button>
                            <div className="flex-1">
                              <label
                                className={`block cursor-pointer ${result.checked ? 'line-through opacity-60' : ''}`}
                              >
                                {scenario.description}
                              </label>
                              {(!result.checked || hasNotes) && (
                                <div className="mt-2">
                                  <TextArea
                                    aria-label="Notes"
                                    value={result.notes || ''}
                                    onChange={(e) =>
                                      updateTestResult(selectedRole, category.id, scenario.id, {
                                        ...result,
                                        notes: e.target.value,
                                      })
                                    }
                                    placeholder="Add notes if this test failed or needs clarification..."
                                    size="sm"
                                    rows={2}
                                  />
                                </div>
                              )}
                            </div>
                            {hasNotes && <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5" />}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            ))}
          </div>

          <Card className="p-6 mt-8">
            <h3 className="font-bold mb-3">
              Quick Links for {currentRole.name.split(' - ')[0]} Testing
            </h3>
            <div className="flex flex-wrap gap-2">
              <a href="/" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  Home
                </Button>
              </a>
              <a href="/games" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  Games
                </Button>
              </a>
              <a href="/listings" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  Handheld Reports
                </Button>
              </a>
              <a href="/pc-listings" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  PC Reports
                </Button>
              </a>
              <a href="/profile" target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  Profile
                </Button>
              </a>
              {['moderator', 'admin', 'superadmin', 'developer'].includes(selectedRole) && (
                <a href="/admin" target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm">
                    Admin Dashboard
                  </Button>
                </a>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}
