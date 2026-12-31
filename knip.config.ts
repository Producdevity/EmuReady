import type { KnipConfig } from 'knip'

const config: KnipConfig = {
  entry: [
    'prisma/seed-permissions.ts', // run through the db:seed:permissions wrapper script
    'prisma/seeders/hardware/export.ts', // run by hand against production, see its header
    'src/app/buttons/*.css', // globals.css imports the styles and one corner file
  ],
  ignore: [
    'public/sw.js', // registered by URL
    'tests/auth.setup.ts', // Playwright setup project
  ],
  ignoreIssues: {
    'src/types/igdb.ts': ['enumMembers'], // IGDB's game type values
  },
  ignoreDependencies: [
    'dotenv-cli', // binary used by scripts/db-cmd.sh
  ],
}

export default config
