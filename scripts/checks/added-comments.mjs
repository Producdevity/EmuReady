import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const base = process.argv[2]
if (!base) {
  console.error('Usage: added-comments.mjs <base ref>')
  process.exit(2)
}

const sourceFile = /\.(ts|tsx|js|jsx|mjs|cjs|css|prisma)$/
const commentLine = /^\s*(\/\/|\/\*|\*(?!\*?\/)|\{\s*\/\*)/

const diff = execFileSync(
  'git',
  ['diff', '--unified=0', '--no-color', `${base}...HEAD`, '--', '.'],
  {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  },
)

const added = []
let file = null
let line = 0
for (const text of diff.split('\n')) {
  if (text.startsWith('+++ ')) {
    const path = text.slice(4).replace(/^b\//, '')
    file = path === '/dev/null' || !sourceFile.test(path) ? null : path
  } else if (text.startsWith('@@')) {
    line = Number(/\+(\d+)/.exec(text)?.[1] ?? 0)
  } else if (text.startsWith('+')) {
    if (file && commentLine.test(text.slice(1))) {
      added.push({ file, line, text: text.slice(1).trim() })
    }
    line += 1
  }
}

const report = added.map((comment) => `${comment.file}:${comment.line} ${comment.text}`)
console.log(report.length > 0 ? report.join('\n') : 'No comments added.')

for (const comment of added) {
  console.log(
    `::notice file=${comment.file},line=${comment.line}::Added comment. Keep it only if it explains a constraint the code cannot.`,
  )
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = added.map(
    (comment) =>
      `| \`${comment.file}:${comment.line}\` | \`${comment.text.replaceAll('|', '\\|').replaceAll('`', "'")}\` |`,
  )
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    added.length === 0
      ? '### Added comments\n\nNone.\n'
      : `### Added comments (${added.length})\n\n| Where | Comment |\n| -- | -- |\n${rows.join('\n')}\n`,
  )
}
