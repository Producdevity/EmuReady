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

export default {
  meta: { name: 'emuready' },
  rules: {
    'no-disable-directives': noDisableDirectives,
    'require-admin-auth': requireAdminAuth,
  },
}
