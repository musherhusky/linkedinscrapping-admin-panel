import MessageRenderer from './MessageRenderer'

export default function ChatThread({ messages }) {
  return (
    <div className="space-y-4 max-h-[360px] overflow-y-auto">
      {messages.map((m, i) => (
        <div key={i} className={m.role === 'user' ? 'text-sm text-ink font-medium' : ''}>
          {m.role === 'user' ? m.content : <MessageRenderer blocks={m.blocks} />}
        </div>
      ))}
    </div>
  )
}
