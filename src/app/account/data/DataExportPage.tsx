'use client'

import { useUser } from '@clerk/nextjs'
import { useMutation } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { SignedOutPage } from '@/components/auth/SignedOutPage'
import { Button, Card, PageSkeletonLoading } from '@/components/ui'
import toast from '@/lib/toast'

export function DataExportPage() {
  const { isLoaded, isSignedIn } = useUser()
  const exportData = useMutation({
    mutationFn: downloadExport,
    onError: () => {
      toast.error('The file could not be made. Try again.')
    },
  })

  if (!isLoaded) return <PageSkeletonLoading />
  if (!isSignedIn) {
    return <SignedOutPage title="Download my data" detail="Sign in to download your data" />
  }

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <h1 className="text-title">Download my data</h1>
      <Card className="mt-6 max-w-170">
        <h2 className="text-section">What the file contains</h2>
        <ul className="mt-3 list-disc space-y-2.5 pl-5 marker:text-soft">
          <li>Profile with name, email, bio, role and trust</li>
          <li>Handheld Reports and PC Reports</li>
          <li>Comments and votes</li>
          <li>Your last 100 notifications</li>
        </ul>
        <Button
          icon={Download}
          isLoading={exportData.isPending}
          onClick={() => exportData.mutate()}
          className="mt-6"
        >
          Download JSON file
        </Button>
      </Card>
    </div>
  )
}

async function downloadExport() {
  const response = await fetch('/api/account/export')
  if (!response.ok) throw new Error(`The data export answered ${response.status}`)
  const disposition = response.headers.get('content-disposition') ?? ''
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = /filename="(.+)"/.exec(disposition)?.[1] ?? 'emuready-data-export.json'
  link.click()
  URL.revokeObjectURL(url)
}
