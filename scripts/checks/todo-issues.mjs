import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const sourceFile = /\.(ts|tsx|js|jsx|mjs|cjs)$/
const marker = /(\/\/|\/\*|^\s*\*)\s*(TODO|FIXME|HACK|XXX)\b/
const linked = /(TODO|FIXME)\(EMU-\d+\)/

const files = execFileSync('git', ['ls-files', 'src', 'tests', 'scripts', 'prisma'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => sourceFile.test(file))

const unlinked = files.flatMap((file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      marker.test(line) && !linked.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : [],
    ),
)

if (unlinked.length > 0) {
  console.error('Each TODO must name its Linear issue, as TODO(EMU-123): ...')
  console.error(unlinked.join('\n'))
  process.exit(1)
}
