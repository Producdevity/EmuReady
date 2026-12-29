import { LegalPage, type LegalSection } from '@/components/legal/LegalPage'
import { env } from '@/lib/env'
import { generatePageMetadata } from '@/lib/seo/metadata'
import type { Metadata } from 'next'

export const metadata: Metadata = generatePageMetadata(
  'Terms of Service',
  'Review the terms and conditions for using EmuReady platform and services.',
  '/terms',
)

const sections: LegalSection[] = [
  {
    title: '1. Acceptance of Terms',
    content: (
      <>
        <p>
          By accessing and using EmuReady (&ldquo;the Service&rdquo;), you accept and agree to be
          bound by the terms and provision of this agreement. If you do not agree to abide by the
          above, please do not use this service.
        </p>
      </>
    ),
  },
  {
    title: '2. Description of Service',
    content: (
      <>
        <p>EmuReady is a community-driven platform that allows users to:</p>
        <ul>
          <li>Share and view emulation compatibility reports</li>
          <li>Rate and comment on gaming experiences</li>
          <li>Browse games, emulators, and device information</li>
          <li>Create and manage user profiles</li>
          <li>Participate in community discussions</li>
        </ul>
      </>
    ),
  },
  {
    title: '3. User Accounts',
    content: (
      <>
        <p>To access certain features of the Service, you must create an account. You agree to:</p>
        <ul>
          <li>Provide accurate, current, and complete information during registration</li>
          <li>Maintain and promptly update your account information</li>
          <li>
            Maintain the security of your password and accept responsibility for all activities
            under your account
          </li>
          <li>Notify us immediately of any unauthorized use of your account</li>
          <li>Not create multiple accounts or share your account with others</li>
        </ul>
      </>
    ),
  },
  {
    title: '4. Acceptable Use Policy',
    content: (
      <>
        <p>You agree to use EmuReady responsibly and not to:</p>
        <ul>
          <li>Post false, misleading, or malicious content</li>
          <li>Harass, abuse, or harm other users</li>
          <li>Share copyrighted material without permission</li>
          <li>Promote piracy or illegal activities</li>
          <li>Spam or flood the platform with repetitive content</li>
          <li>Attempt to hack, disrupt, or compromise the Service</li>
          <li>Create fake accounts or manipulate ratings/reviews</li>
          <li>Use the Service for commercial purposes without authorization</li>
        </ul>
      </>
    ),
  },
  {
    title: '5. Contact Information',
    content: (
      <>
        <p>If you have any questions about these Terms of Service, please contact us:</p>
        <ul>
          <li>
            <strong>GitHub Issues:</strong>{' '}
            <a href={env.GITHUB_ISSUES_URL} target="_blank" rel="noopener noreferrer">
              {env.GITHUB_ISSUES_URL}
            </a>
          </li>
          <li>
            <strong>Email:</strong>{' '}
            <a href={`mailto:${env.EMUREADY_EMAIL}`}>{env.EMUREADY_EMAIL}</a>
          </li>
        </ul>
      </>
    ),
  },
]

export default function TermsOfServicePage() {
  return <LegalPage title="Terms of Service" updatedOn="April 1, 2026" sections={sections} />
}
