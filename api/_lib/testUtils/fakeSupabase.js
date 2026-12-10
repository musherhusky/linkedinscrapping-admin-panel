import { vi } from 'vitest'

function makeBuilder(result) {
  const builder = {}
  const methods = ['select', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'order', 'limit', 'insert', 'upsert', 'single', 'maybeSingle']
  methods.forEach((m) => { builder[m] = vi.fn(() => builder) })
  builder.then = (resolve) => resolve(result)
  return builder
}

// fixtures: { tableName: result } for a table queried once, or
//           { tableName: [result1, result2, ...] } for a table queried
//           multiple times (consumed in call order). result shape:
//           { data, error, count? } — matches the Supabase JS client.
export function fakeSupabase(fixtures) {
  const counters = {}
  const builders = {}
  const from = vi.fn((table) => {
    const fx = fixtures[table]
    let result
    if (Array.isArray(fx)) {
      const i = counters[table] || 0
      result = fx[Math.min(i, fx.length - 1)]
      counters[table] = i + 1
    } else {
      result = fx ?? { data: [], error: null, count: 0 }
    }
    const builder = makeBuilder(result)
    builders[table] = builders[table] || []
    builders[table].push(builder)
    return builder
  })
  return { from, builders }
}
