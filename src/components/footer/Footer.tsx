import { Heart } from 'lucide-react'
import { cacheLife } from 'next/cache'
import { CookieSettingsButton } from '@/components/CookieSettingsButton'
import { FooterAppLink } from '@/components/footer/components/FooterAppLink'
import { FooterLink } from '@/components/footer/components/FooterLink'
import { navigationItems } from '@/components/header/navigation'
import { Logo } from '@/components/logo/Logo'
import { AppearanceSelects } from '@/components/ui/AppearanceSelects'
import { env } from '@/lib/env'

async function CopyrightYear() {
  'use cache'
  cacheLife('days')
  return new Date().getUTCFullYear()
}

function Footer() {
  return (
    <footer className="mt-14 border-t border-line text-soft desk:mt-22 print:hidden">
      <div className="page-width grid grid-cols-2 large-text:grid-cols-1 gap-8 pt-10 pb-12 desk:pb-20 desk:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <section className="max-desk:col-span-full">
          <Logo width={78} className="mb-3" />
          <h2 className="mb-2.5 font-bold text-ink">EmuReady</h2>
          <p className="max-w-80">Compatibility Reports for handhelds, phones and PCs.</p>
          <div className="my-5 flex flex-wrap gap-2.5">
            <FooterAppLink href={env.EMUREADY_BETA_URL} appName="emuready_beta">
              EmuReady on Google Play
            </FooterAppLink>
            <FooterAppLink href={env.EMUREADY_LITE_GITHUB_URL} appName="emuready_lite">
              App releases on GitHub
            </FooterAppLink>
          </div>
          <AppearanceSelects />
        </section>

        <section>
          <h2 className="mb-2.5 font-bold text-ink">Browse</h2>
          <ul>
            {navigationItems.map((item) => (
              <FooterLink key={item.href} href={item.href} label={item.label} />
            ))}
            <FooterLink href="/downloads" label="Android App" />
          </ul>
        </section>

        <section>
          <h2 className="mb-2.5 font-bold text-ink">Community</h2>
          <ul>
            <FooterLink href={env.GITHUB_CONTRIBUTING_URL} label="Contribute" />
            <FooterLink href={env.GITHUB_REQUEST_EMULATOR_URL} label="Add Your Emulator" />
            <FooterLink href={env.GITHUB_URL} label="GitHub" />
            <FooterLink href={env.DISCORD_URL} label="Discord" />
            <FooterLink href={env.PATREON_URL} label="Patreon" />
            <FooterLink href={env.KOFI_URL} label="Ko-fi" />
          </ul>
        </section>

        <section>
          <h2 className="mb-2.5 font-bold text-ink">About</h2>
          <ul>
            <FooterLink href={env.GITHUB_README_URL} label="About EmuReady" />
            <FooterLink href={env.GITHUB_SUPPORT_URL} label="Support" />
            <FooterLink href="/docs/api" label="API Documentation" />
            <FooterLink href="/privacy" label="Privacy Policy" />
            <FooterLink href="/terms" label="Terms of Service" />
            <li>
              <CookieSettingsButton className="cursor-pointer py-1 text-left hover:text-ink">
                Cookie Settings
              </CookieSettingsButton>
            </li>
          </ul>
        </section>

        <p className="col-span-full flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
          <span>
            © <CopyrightYear /> EmuReady. All rights reserved.
          </span>
          <span>
            Built with{' '}
            <Heart aria-hidden className="inline size-4 fill-danger align-[-0.15em] text-danger" />
            <span className="sr-only">love</span> by your mom
          </span>
        </p>
      </div>
    </footer>
  )
}

export default Footer
