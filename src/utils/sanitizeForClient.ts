import superjson from 'superjson'

function sanitizeForClient<T>(input: T): T {
  const serialized = superjson.stringify(input)
  return superjson.parse<T>(serialized)
}

export default sanitizeForClient
