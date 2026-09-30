import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import MessageRenderer from './MessageRenderer'

describe('MessageRenderer', () => {
  it('renders a text block', () => {
    render(<MessageRenderer blocks={[{ type: 'text', content: 'Resumen de tu actividad' }]} />)
    expect(screen.getByText('Resumen de tu actividad')).toBeInTheDocument()
  })

  it('renders a kpi block via KpiCard', () => {
    render(<MessageRenderer blocks={[{ type: 'kpi', label: 'Posts', value: 42 }]} />)
    expect(screen.getByText('Posts')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('renders a table block', () => {
    render(<MessageRenderer blocks={[{ type: 'table', columns: [{ key: 'name', label: 'Nombre' }], rows: [{ name: 'Acme' }] }]} />)
    expect(screen.getByText('Nombre')).toBeInTheDocument()
    expect(screen.getByText('Acme')).toBeInTheDocument()
  })

  it('silently drops an invalid block instead of crashing', () => {
    render(<MessageRenderer blocks={[{ type: 'video', url: 'x' }, { type: 'text', content: 'ok' }]} />)
    expect(screen.getByText('ok')).toBeInTheDocument()
  })
})
