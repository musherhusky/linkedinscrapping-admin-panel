import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import KpiCard from './KpiCard'

describe('KpiCard', () => {
  it('renders the label and value', () => {
    render(<KpiCard label="Posts" value="217" />)
    expect(screen.getByText('Posts')).toBeInTheDocument()
    expect(screen.getByText('217')).toBeInTheDocument()
  })

  it('renders a positive trend with the good-color badge', () => {
    render(<KpiCard label="Posts" value="217" trend={12} />)
    const badge = screen.getByText('+12%')
    expect(badge.closest('span')).toHaveClass('text-good')
  })

  it('renders a negative trend with the bad-color badge', () => {
    render(<KpiCard label="Posts" value="217" trend={-21} />)
    const badge = screen.getByText('21%')
    expect(badge.closest('span')).toHaveClass('text-bad')
  })
})
