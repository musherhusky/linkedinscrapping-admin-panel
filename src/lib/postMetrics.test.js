import { describe, it, expect } from 'vitest'
import { totalReactions, pctChange } from './postMetrics'

describe('totalReactions', () => {
  it('sums a reactions array', () => {
    expect(totalReactions({ reactions: [{ type: 'like', count: 5 }, { type: 'celebrate', count: 3 }] })).toBe(8)
  })
  it('falls back to likes when reactions is not an array', () => {
    expect(totalReactions({ reactions: null, likes: 7 })).toBe(7)
  })
})

describe('pctChange', () => {
  it('computes a rounded percent delta', () => {
    expect(pctChange(2, 1)).toBe(100)
  })
  it('returns null when there is no previous value', () => {
    expect(pctChange(5, 0)).toBeNull()
  })
})
