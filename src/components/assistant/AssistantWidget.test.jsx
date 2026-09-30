import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import i18n from '../../i18n'
import AssistantWidget from './AssistantWidget'

vi.mock('../../supabaseClient', () => ({
  supabase: { auth: { getSession: () => Promise.resolve({ data: { session: null } }) } },
}))

function renderWidget() {
  return render(<I18nextProvider i18n={i18n}><AssistantWidget /></I18nextProvider>)
}

describe('AssistantWidget', () => {
  it('starts closed', () => {
    renderWidget()
    expect(screen.queryByPlaceholderText(i18n.t('assistant.placeholder'))).not.toBeInTheDocument()
  })

  it('opens the panel on toggle click', () => {
    renderWidget()
    fireEvent.click(screen.getByRole('button', { name: i18n.t('assistant.title') }))
    expect(screen.getByPlaceholderText(i18n.t('assistant.placeholder'))).toBeInTheDocument()
  })
})
