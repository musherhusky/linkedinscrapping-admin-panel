import { describe, it, expect } from 'vitest'
import { isValidBlock } from './blocks'

describe('isValidBlock', () => {
  it('accepts a valid text block', () => {
    expect(isValidBlock({ type: 'text', content: 'hola' })).toBe(true)
  })
  it('accepts a valid kpi block', () => {
    expect(isValidBlock({ type: 'kpi', label: 'Posts', value: 217 })).toBe(true)
  })
  it('accepts a valid chart block', () => {
    expect(isValidBlock({ type: 'chart', chartType: 'line', title: 'x', data: [], xKey: 'day', yKeys: ['posts'] })).toBe(true)
  })
  it('accepts a valid table block', () => {
    expect(isValidBlock({ type: 'table', columns: [], rows: [] })).toBe(true)
  })
  it('rejects an unknown type', () => {
    expect(isValidBlock({ type: 'video', url: 'x' })).toBe(false)
  })
  it('rejects a text block missing content', () => {
    expect(isValidBlock({ type: 'text' })).toBe(false)
  })
  it('rejects null/undefined', () => {
    expect(isValidBlock(null)).toBe(false)
    expect(isValidBlock(undefined)).toBe(false)
  })
})
