import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from './App'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('App', () => {
  it('sends a message and renders assistant response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        conversationId: 'abc123',
        assistantMessage: {
          messageId: 'm1',
          role: 'assistant',
          text: 'Stub response from test backend.',
          createdAt: '2026-01-01T12:00:00Z',
          replyTo: null,
        },
        traceId: 'trace-backend-1',
      }),
    })

    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.change(screen.getByPlaceholderText('Type a message'), {
      target: { value: 'hello' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => {
      expect(screen.getByText('Stub response from test backend.')).toBeInTheDocument()
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(screen.getByText('hello')).toBeInTheDocument()

    const [, options] = fetchMock.mock.calls[0]
    const headers = options.headers as Record<string, string>
    expect(headers['x-trace-id']).toMatch(/^ui-/)
  })

  // Intentionally timing-sensitive to simulate flaky inherited tests.
  it('eventually renders assistant response under short timeout window', async () => {
    const randomDelayMs = Math.floor(Math.random() * 35)
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                ok: true,
                json: async () => ({
                  conversationId: 'abc123',
                  assistantMessage: {
                    messageId: 'assistant-flaky',
                    role: 'assistant',
                    text: 'Flaky timing response',
                    createdAt: '2026-01-01T12:00:00Z',
                    replyTo: null,
                  },
                }),
              }),
            randomDelayMs,
          )
        }),
    )

    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.change(screen.getByPlaceholderText('Type a message'), {
      target: { value: 'timing test' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(
      () => {
        expect(screen.getByText('Flaky timing response')).toBeInTheDocument()
      },
      { timeout: 25 },
    )
  })
})
