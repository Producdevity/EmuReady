'use client'

import { Shield, ShieldCheck, ShieldX } from 'lucide-react'
import { useState } from 'react'
import {
  Button,
  TextArea,
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

interface Props {
  reportType: ListingType
  reportId: string
  emulatorId: string
  authorId: string | null
  isAlreadyVerified: boolean
  verificationId?: string
  onSuccess?: () => void
}

export function VerifyReportButton(props: Props) {
  const [isVerifyDialogOpen, setIsVerifyDialogOpen] = useState(false)
  const [isUnverifyDialogOpen, setIsUnverifyDialogOpen] = useState(false)
  const [notes, setNotes] = useState('')

  const currentUserQuery = api.users.me.useQuery()
  const userId = currentUserQuery.data?.id

  const verifiedDeveloperQuery = api.emulators.getVerifiedDeveloper.useQuery(
    { emulatorId: props.emulatorId },
    { enabled: !!userId && !!props.emulatorId },
  )

  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const reportName = REPORT_KINDS[props.reportType].noun

  const verifyMutation = router.verify.useMutation({
    onSuccess: () => {
      toast.success('Report verified')
      setIsVerifyDialogOpen(false)
      setNotes('')
      props.onSuccess?.()
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to verify the report')
    },
  })

  const removeVerificationMutation = router.removeVerification.useMutation({
    onSuccess: () => {
      toast.success('Verification removed')
      setIsUnverifyDialogOpen(false)
      props.onSuccess?.()
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to remove the verification')
    },
  })

  const handleVerify = () => {
    verifyMutation.mutate({ reportId: props.reportId, notes: notes.trim() || undefined })
  }

  const handleUnverify = () => {
    if (!props.verificationId) return
    removeVerificationMutation.mutate({ verificationId: props.verificationId })
  }

  if (!currentUserQuery.data) return null

  if (!verifiedDeveloperQuery.data) return null

  if (props.authorId === userId) return null

  if (!roleIncludesRole(currentUserQuery.data.role, Role.DEVELOPER)) return null

  const isLoading = verifyMutation.isPending || removeVerificationMutation.isPending

  if (props.isAlreadyVerified) {
    return (
      <>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              icon={ShieldCheck}
              aria-label="Remove verification"
              disabled={isLoading}
              onClick={() => setIsUnverifyDialogOpen(true)}
              className="text-green-600 hover:text-green-700 border-green-200 hover:border-green-300"
            />
          </TooltipTrigger>
          <TooltipContent>Remove verification</TooltipContent>
        </Tooltip>
        <AlertDialog open={isUnverifyDialogOpen} onOpenChange={setIsUnverifyDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove Verification</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to remove your verification from this {reportName}? This
                action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleUnverify}
                disabled={isLoading}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                <ShieldX className="h-4 w-4 mr-2" />
                Remove Verification
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    )
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            icon={Shield}
            aria-label={`Verify this ${reportName}`}
            disabled={isLoading}
            onClick={() => setIsVerifyDialogOpen(true)}
            className="text-blue-600 hover:text-blue-700 border-blue-200 hover:border-blue-300"
          />
        </TooltipTrigger>
        <TooltipContent>Verify this {reportName}</TooltipContent>
      </Tooltip>
      <AlertDialog open={isVerifyDialogOpen} onOpenChange={setIsVerifyDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Verify report</AlertDialogTitle>
            <AlertDialogDescription>
              As a verified developer for this emulator, you can verify that this {reportName} is
              accurate and helpful to the community.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <label htmlFor="verification-notes" className="block text-sm font-medium mb-2">
              Notes (optional)
            </label>
            <TextArea
              id="verification-notes"
              placeholder="Add any notes about this verification..."
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={500}
              rows={3}
            />
            <div className="text-xs text-gray-500 mt-1">{notes.length}/500 characters</div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleVerify}
              disabled={isLoading}
              className="bg-green-600 hover:bg-green-700"
            >
              <ShieldCheck className="h-4 w-4 mr-2" />
              Verify report
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
