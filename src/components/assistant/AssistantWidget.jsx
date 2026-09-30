import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssistant } from './useAssistant'
import ChatThread from './ChatThread'

export default function AssistantWidget() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const { messages, send, sending, error } = useAssistant()

  const submit = (e) => {
    e.preventDefault()
    if (!input.trim() || sending) return
    send(input.trim())
    setInput('')
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-[360px] bg-panel border border-line rounded-tile shadow-tile p-4">
          <p className="text-sm font-semibold text-ink mb-3">{t('assistant.title')}</p>
          <ChatThread messages={messages} />
          {sending && <p className="text-xs text-mut mt-2">{t('assistant.thinking')}</p>}
          {error && <p className="text-xs text-bad mt-2">{t('assistant.error')}</p>}
          <form onSubmit={submit} className="flex gap-2 mt-3">
            <input
              value={input} onChange={(e) => setInput(e.target.value)}
              placeholder={t('assistant.placeholder')}
              className="flex-1 h-[36px] px-3 rounded-input border border-line bg-panel text-ink text-[13px]"
            />
            <button type="submit" className="px-3 py-1.5 rounded-btn bg-acc-fill text-white text-xs font-semibold">
              {t('assistant.send')}
            </button>
          </form>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('assistant.title')}
        className="w-12 h-12 rounded-full bg-acc-fill text-white shadow-tile flex items-center justify-center"
      >
        AI
      </button>
    </div>
  )
}
