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

export default {
  meta: { name: 'emuready' },
  rules: {
    'no-disable-directives': noDisableDirectives,
    'persistence-file-names': persistenceFileNames,
    'require-admin-auth': requireAdminAuth,
    'todo-needs-issue': todoNeedsIssue,
  },
}
