import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import TableBlock from './TableBlock'

describe('TableBlock', () => {
  it('renders string cell values normally', () => {
    render(<TableBlock block={{ columns: [{ key: 'name', label: 'Nombre' }], rows: [{ name: 'Acme' }] }} />)
    expect(screen.getByText('Acme')).toBeInTheDocument()
  })

  // Defense in depth: isValidBlock should reject this upstream, but if an
  // object cell value somehow reaches the component directly, it must render
  // as a stringified fallback instead of crashing with React's
  // "Objects are not valid as a React child".
  it('renders a stringified fallback instead of crashing on an object cell value', () => {
    const block = { columns: [{ key: 'meta', label: 'Meta' }], rows: [{ meta: { nested: true, count: 3 } }] }
    expect(() => render(<TableBlock block={block} />)).not.toThrow()
    expect(screen.getByText('{"nested":true,"count":3}')).toBeInTheDocument()
  })

  it('renders a stringified fallback for an array cell value', () => {
    const block = { columns: [{ key: 'tags', label: 'Tags' }], rows: [{ tags: ['a', 'b'] }] }
    render(<TableBlock block={block} />)
    expect(screen.getByText('["a","b"]')).toBeInTheDocument()
  })
})
