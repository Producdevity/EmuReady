import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  entry: [
    'prisma/seed-permissions.ts', // run through the db:seed:permissions wrapper script
    'prisma/seeders/hardware/export.ts', // run by hand against production, see its header
    'scripts/get-patreon-campaign-id.ts', // run by hand to find PATREON_CAMPAIGN_ID
  ],
  ignore: [
    'public/sw.js', // generated service worker
    'tests/auth.setup.ts', // Playwright setup project
    'src/components/listings/AuthorDisplay.tsx', // EMU-180
  ],
  ignoreIssues: {
    'src/types/igdb.ts': ['types', 'enumMembers'], // mirrors the IGDB API
    'src/app/testing/testScenarios.ts': ['types'],
  },
  ignoreDependencies: [
    'dotenv-cli', // `dotenv` binary used by scripts/db-cmd.sh
  ],
}

export default config
