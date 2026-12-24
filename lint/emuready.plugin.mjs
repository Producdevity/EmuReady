import { dirname, relative, resolve } from 'node:path'

const disableDirective = /^\s*(?:eslint|oxlint)-disable|^\s*@ts-(?:ignore|expect-error|nocheck)\b/

const noDisableDirectives = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow comments that switch off lint or type checks.' },
    messages: {
      directive: 'Fix the reported problem instead of switching the check off.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (disableDirective.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: 'directive' })
          }
        }
      },
    }
  },
}

const taskMarker = /\b(?:TODO|FIXME|HACK|XXX)\b/
const linkedTask = /\b(?:TODO|FIXME)\((?:EMU-\d+|#\d+)\)/

const todoNeedsIssue = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Require every TODO to name the issue that tracks it.' },
    messages: {
      unlinked: 'Name the issue that tracks this, as TODO(#123): ... or TODO(EMU-123): ...',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (taskMarker.test(comment.value) && !linkedTask.test(comment.value)) {
            context.report({ loc: comment.loc, messageId: 'unlinked' })
          }
        }
      },
    }
  },
}

function isAuthProtectCall(node) {
  return (
    node.callee.type === 'MemberExpression' &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'auth' &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === 'protect'
  )
}

const requireAdminAuth = {
  meta: {
    type: 'problem',
    docs: { description: 'Require admin pages, layouts and route handlers to check sign-in.' },
    messages: {
      missing:
        "Call `await auth.protect()` from '@clerk/nextjs/server' here. Middleware no longer checks admin routes.",
    },
    schema: [],
  },
  create(context) {
    let protectedFile = false
    return {
      CallExpression(node) {
        if (isAuthProtectCall(node)) protectedFile = true
      },
      'Program:exit'(node) {
        if (!protectedFile) context.report({ node, messageId: 'missing' })
      },
    }
  },
}

const persistenceFileName =
  /(?:\.prisma|\.errors)(?:\.test)?\.ts$|^prisma\.repository(?:\.test)?\.ts$/

const persistenceFileNames = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Keep Prisma query contracts in persistence folders named *.prisma.ts.' },
    messages: {
      name: 'Name persistence files <topic>.prisma.ts (Prisma error mapping: <topic>.errors.ts).',
    },
    schema: [],
  },
  create(context) {
    return {
      Program(node) {
        const fileName = context.filename.split(/[\\/]/).pop() ?? ''
        if (!persistenceFileName.test(fileName)) context.report({ node, messageId: 'name' })
      },
    }
  },
}

const mockFunction = /^(?:mock|doMock|unmock|doUnmock|importActual|importMock)$/

function isMockCall(node) {
  return (
    node.callee.type === 'MemberExpression' &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'vi' &&
    node.callee.property.type === 'Identifier' &&
    mockFunction.test(node.callee.property.name)
  )
}

const noParentImports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Import files of src from other folders with the @/ alias.' },
    messages: {
      parent: "Import '{{alias}}' instead.",
    },
    schema: [],
  },
  create(context) {
    const sourceRoot = resolve(context.cwd, 'src')

    function check(source) {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') return
      if (!source.value.startsWith('../')) return
      const target = relative(sourceRoot, resolve(dirname(context.filename), source.value))
      if (target.startsWith('..')) return
      context.report({ node: source, messageId: 'parent', data: { alias: `@/${target}` } })
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source),
      CallExpression(node) {
        if (isMockCall(node)) check(node.arguments[0])
      },
    }
  },
}

export default {
  meta: { name: 'emuready' },
  rules: {
    'no-disable-directives': noDisableDirectives,
    'no-parent-imports': noParentImports,
    'persistence-file-names': persistenceFileNames,
    'require-admin-auth': requireAdminAuth,
    'todo-needs-issue': todoNeedsIssue,
  },
}
