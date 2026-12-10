import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../i18n'
import MessageErrorBoundary from './MessageErrorBoundary'

function Throws() {
  throw new Error('boom')
}

describe('MessageErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders its children when nothing throws', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MessageErrorBoundary><p>ok</p></MessageErrorBoundary>
      </I18nextProvider>,
    )
    expect(screen.getByText('ok')).toBeInTheDocument()
  })

  it('renders the assistant.error fallback instead of propagating a render error', () => {
    // React logs the caught error to the console by default; silence it so
    // the test output stays clean, and to prove we intentionally expect a throw.
    vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <I18nextProvider i18n={i18n}>
        <MessageErrorBoundary><Throws /></MessageErrorBoundary>
      </I18nextProvider>,
    )

    expect(screen.getByText(i18n.t('assistant.error'))).toBeInTheDocument()
    expect(screen.queryByText('ok')).not.toBeInTheDocument()
  })
})
