import { ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { type SubmitEvent, useId, useState } from 'react'
import { Badge, Button, Card, Input, LocalizedDate, TextArea } from '@/components/ui'
import { CHAR_LIMITS } from '@/data/constants'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { getTrustLevel } from '@/lib/trust/config'
import { type RouterOutput } from '@/types/trpc'
import { formatUserRole } from '@/utils/format'
import getErrorMessage from '@/utils/getErrorMessage'
import { ProfilePicture } from './ProfilePicture'

interface Props {
  profile: RouterOutput['users']['getProfile']
}

export function ProfileForm(props: Props) {
  const { profile } = props
  const id = useId()
  const utils = api.useUtils()
  const [draft, setDraft] = useState<{ name: string; bio: string } | null>(null)
  const values = draft ?? { name: profile.name ?? '', bio: profile.bio ?? '' }

  const update = api.users.update.useMutation({
    onSuccess: (result, sent) => {
      utils.users.getProfile.setData(
        undefined,
        (current) => current && { ...current, ...result.profile },
      )
      setDraft((current) => (current === sent ? null : current))
      toast.success('Profile saved')
      return utils.users.invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'The profile could not be saved'))
    },
  })

  function save(event: SubmitEvent) {
    event.preventDefault()
    setDraft(values)
    update.mutate(values)
  }

  return (
    <Card>
      <div className="flex items-center gap-4.5">
        <ProfilePicture name={profile.name} />
        <div className="min-w-0">
          <h2 className="text-section wrap-anywhere">{profile.name ?? 'Anonymous'}</h2>
          <p className="text-soft">
            Member since <LocalizedDate date={profile.createdAt} format="monthYear" />
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge size="sm">{formatUserRole(profile.role)}</Badge>
            <Badge size="sm">
              {`${getTrustLevel(profile.trustScore).name}, trust ${profile.trustScore.toLocaleString('en')}`}
            </Badge>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="mt-5">
        <label htmlFor={`${id}-name`} className="mb-2 block font-medium">
          Name
        </label>
        <Input
          id={`${id}-name`}
          required
          autoComplete="nickname"
          value={values.name}
          onChange={(event) => setDraft({ ...values, name: event.target.value })}
        />
        <label htmlFor={`${id}-bio`} className="mt-5 mb-2 block font-medium">
          Bio
        </label>
        <TextArea
          id={`${id}-bio`}
          rows={3}
          maxLength={CHAR_LIMITS.DESCRIPTION}
          placeholder="Write a short bio"
          aria-describedby={`${id}-bio-length`}
          value={values.bio}
          onChange={(event) => setDraft({ ...values, bio: event.target.value })}
        />
        <p id={`${id}-bio-length`} className="mt-2 px-1 text-sm text-soft tabular-nums">
          {`${values.bio.length} of ${CHAR_LIMITS.DESCRIPTION}`}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="submit" isLoading={update.isPending} className="max-sm:w-full">
            Save changes
          </Button>
          <Button asChild variant="secondary" icon={ExternalLink} className="max-sm:w-full">
            <Link href={`/users/${profile.id}`}>View public page</Link>
          </Button>
        </div>
      </form>
    </Card>
  )
}
