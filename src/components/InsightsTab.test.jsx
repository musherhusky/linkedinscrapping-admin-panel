import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n from '../i18n'
import InsightsTab from './InsightsTab'

vi.mock('../supabaseClient', () => ({
  supabase: { auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 'tok' } } }) } },
}))

describe('InsightsTab', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ blocks: [{ type: 'text', content: 'Tu semana en resumen' }], cached: true }),
    })
  })

  it('fetches and renders the daily insight', async () => {
    render(<I18nextProvider i18n={i18n}><InsightsTab /></I18nextProvider>)
    await waitFor(() => expect(screen.getByText('Tu semana en resumen')).toBeInTheDocument())
    expect(global.fetch).toHaveBeenCalledWith('/api/insights', expect.objectContaining({
      headers: { Authorization: 'Bearer tok' },
    }))
  })

  it('shows the error state when fetch rejects (network failure), instead of loading forever', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('network down'))
    render(<I18nextProvider i18n={i18n}><InsightsTab /></I18nextProvider>)
    await waitFor(() => expect(screen.getByText(i18n.t('assistant.error'))).toBeInTheDocument())
  })
})
