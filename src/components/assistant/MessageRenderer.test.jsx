import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen } from '@testing-library/react'
import MessageRenderer from './MessageRenderer'

// jsdom has no ResizeObserver; recharts' ResponsiveContainer needs one to mount.
beforeAll(() => {
  if (!global.ResizeObserver) {
    global.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

describe('MessageRenderer', () => {
  it('renders a text block', () => {
    render(<MessageRenderer blocks={[{ type: 'text', content: 'Resumen de tu actividad' }]} />)
    expect(screen.getByText('Resumen de tu actividad')).toBeInTheDocument()
  })

  it('renders a kpi block via KpiCard including its trend', () => {
    render(<MessageRenderer blocks={[{ type: 'kpi', label: 'Posts', value: 42, delta: 12 }]} />)
    expect(screen.getByText('Posts')).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
    expect(screen.getByText('+12%')).toBeInTheDocument()
  })

  it('renders a chart block', () => {
    render(<MessageRenderer blocks={[{
      type: 'chart', chartType: 'bar', title: 'Actividad', data: [{ day: 'Lun', posts: 5 }],
      xKey: 'day', yKeys: ['posts'],
    }]} />)
    expect(screen.getByText('Actividad')).toBeInTheDocument()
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
