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
    expect(isValidBlock({ type: 'table', columns: [{ key: 'name', label: 'Nombre' }], rows: [{ name: 'Acme' }] })).toBe(true)
  })
  it('accepts a valid table block with zero rows', () => {
    expect(isValidBlock({ type: 'table', columns: [{ key: 'name', label: 'Nombre' }], rows: [] })).toBe(true)
  })
  it('rejects a table block with an empty columns array', () => {
    expect(isValidBlock({ type: 'table', columns: [], rows: [] })).toBe(false)
  })
  it('rejects a table block whose columns are missing a key', () => {
    expect(isValidBlock({ type: 'table', columns: [{ label: 'Nombre' }], rows: [] })).toBe(false)
  })
  it('rejects a table block whose columns are missing a label', () => {
    expect(isValidBlock({ type: 'table', columns: [{ key: 'name' }], rows: [] })).toBe(false)
  })
  it('rejects a table block whose rows is not an array', () => {
    expect(isValidBlock({ type: 'table', columns: [{ key: 'name', label: 'Nombre' }], rows: 'nope' })).toBe(false)
  })
  it('rejects a table block whose rows contain a non-object entry', () => {
    expect(isValidBlock({ type: 'table', columns: [{ key: 'name', label: 'Nombre' }], rows: ['nope'] })).toBe(false)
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
