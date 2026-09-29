import { describe, it, expect } from 'vitest'
import { periodHours, DEFAULT_PERIOD } from './periods'

describe('periodHours', () => {
  it('returns 720 hours for the 30d period', () => {
    expect(periodHours('30d')).toBe(720)
  })

  it('falls back to the default period for an unknown key', () => {
    expect(periodHours('nope')).toBe(periodHours(DEFAULT_PERIOD))
  })
})
