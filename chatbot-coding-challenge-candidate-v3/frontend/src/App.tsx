import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { postChatMessage } from './services/chatApi'
import './App.css'

type Role = 'user' | 'assistant'

type ChatMessage = {
  id: string
  role: Role
  content: string
  timestamp: string
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

function createTraceId(): string {
  return `ui-${crypto.randomUUID()}`
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp)

  if (Number.isNaN(date.getTime())) {
    return timestamp
  }

  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  const hours = String(date.getUTCHours()).padStart(2, '0')
  const minutes = String(date.getUTCMinutes()).padStart(2, '0')

  return `${year}-${month}-${day} ${hours}:${minutes} UTC`
}

function App() {
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const canSend = useMemo(() => draft.trim().length > 0 && !isSending, [draft, isSending])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const userText = draft.trim()
    if (!userText || isSending) {
      return
    }

    const traceId = createTraceId()

    setErrorMessage('')
    setDraft('')

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: userText,
      timestamp: new Date().toISOString()
    }
    setMessages((previous) => [...previous, userMessage])

    setIsSending(true)
    try {
      const data = await postChatMessage(API_BASE_URL, {
        message: userText,
        conversationId,
        traceId
      })
      setConversationId(data.conversation_id)

      const assistantMessage: ChatMessage = {
        id: data.message.id,
        role: 'assistant',
        content: data.message.content,
        timestamp: data.message.timestamp
      }
      setMessages((previous) => [...previous, assistantMessage])
    } catch {
      setErrorMessage('Failed to send message. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <main className="chat-page">
      <section className="chat-panel" aria-label="Candidate chatbot panel">
        <header className="chat-header">
          <h1>Candidate Chatbot Exercise</h1>
          <p>React + FastAPI stubbed chatbot starter project</p>
        </header>

        <div className="message-list" aria-live="polite">
          {messages.length === 0 ? (
            <p className="empty-state">Start by sending a message.</p>
          ) : (
            messages.map((message) => (
              <article key={message.id} className={`message-bubble ${message.role}`}>
                <p>{message.content}</p>
                {message.role === 'assistant' &&
                <p className="timestamp">{formatTimestamp(message.timestamp)}</p>}
                {message.role === 'user' && <button>Delete</button>}
              </article>
            ))
          )}
        </div>

        {errorMessage ? <p className="error-banner">{errorMessage}</p> : null}

        <form className="composer" onSubmit={onSubmit}>
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <input
            id="chat-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Type a message"
            disabled={isSending}
          />
          <button type="submit" disabled={!canSend}>
            {isSending ? 'Sending...' : 'Send'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default App
