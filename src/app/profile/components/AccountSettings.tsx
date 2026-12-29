import { useClerk, useUser } from '@clerk/nextjs'
import { Download, Heart, KeyRound, Mail, Trash2, UserRound } from 'lucide-react'
import Link from 'next/link'
import { Button, IconTile, List, ListRow, Section } from '@/components/ui'
import { maskEmail } from '@/utils/mask-email'
import { AccountSessions } from './AccountSessions'

export function AccountSettings() {
  const { user } = useUser()
  const { openUserProfile } = useClerk()

  if (!user) return null

  const email = user.primaryEmailAddress?.emailAddress
  const provider = user.externalAccounts[0]?.providerTitle()

  return (
    <div className="space-y-7">
      <Section title="Sign-in">
        <List>
          <ListRow
            leading={<IconTile icon={Mail} />}
            title="Email"
            detail={email ? maskEmail(email) : 'Not set'}
            trailing={
              <Button
                variant="secondary"
                size="sm"
                aria-label="Change email"
                onClick={() => openUserProfile()}
              >
                Change
              </Button>
            }
          />
          <ListRow
            leading={<IconTile icon={KeyRound} />}
            title="Password"
            detail={
              user.passwordEnabled
                ? 'Set'
                : provider
                  ? `Not set. You sign in with ${provider}.`
                  : 'Not set'
            }
            trailing={
              <Button
                variant="secondary"
                size="sm"
                aria-label={user.passwordEnabled ? 'Change password' : undefined}
                onClick={() => openUserProfile()}
              >
                {user.passwordEnabled ? 'Change' : 'Set password'}
              </Button>
            }
          />
        </List>
      </Section>

      <Section
        title="Connected accounts"
        actions={
          <Button
            variant="secondary"
            size="sm"
            aria-label="Manage connected accounts"
            onClick={() => openUserProfile()}
          >
            Manage
          </Button>
        }
      >
        <List>
          {user.externalAccounts.map((account) => (
            <ListRow
              key={account.id}
              leading={<IconTile icon={UserRound} />}
              title={account.providerTitle()}
              detail={
                account.username ||
                (account.emailAddress ? maskEmail(account.emailAddress) : 'Connected')
              }
            />
          ))}
          <ListRow
            leading={<IconTile icon={Heart} />}
            title="Patreon"
            detail="Used for beta downloads"
            trailing={
              <Button asChild variant="secondary" size="sm">
                <Link href="/downloads">Open downloads</Link>
              </Button>
            }
          />
        </List>
      </Section>

      <AccountSessions />

      <Section title="Data">
        <List>
          <ListRow
            leading={<IconTile icon={Download} />}
            title="Download my data"
            detail="Reports, comments and votes as a JSON file"
            trailing={
              <Button asChild variant="secondary" size="sm" icon={Download}>
                <Link href="/account/data">Download</Link>
              </Button>
            }
          />
          <ListRow
            leading={<IconTile icon={Trash2} />}
            title="Delete account"
            detail="Your reports stay public without your name"
            trailing={
              <Button asChild variant="danger" size="sm">
                <Link href="/account/delete">Delete account</Link>
              </Button>
            }
          />
        </List>
      </Section>
    </div>
  )
}
