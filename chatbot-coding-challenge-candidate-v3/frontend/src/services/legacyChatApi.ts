export type LegacyChatRequest = {
  message: string
  conversation_id?: string | null
  follow_up_to?: string | null
  trace_id?: string | null
}

type ModernLikeResponse = {
  conversation_id: string
  message: {
    id: string
    role: string
    content: string
    timestamp: string
    follow_up_to?: string | null
  }
  trace_id?: string | null
}

type LegacyMismatchResponse = {
  conversationId: string
  assistantMessage: {
    messageId: string
    role: string
    text: string
    createdAt: string
    replyTo?: string | null
  }
  traceId?: string | null
}

type V0EnvelopeResponse = {
  ok: boolean
  data: {
    conversation: string
    reply: string
    role: string
    created: string
    messageId: string
    parent?: string | null
  }
  diagnostics?: {
    trace?: string | null
    version?: string
  }
}

export type NormalizedChatResponse = {
  conversation_id: string
  message: {
    id: string
    role: string
    content: string
    timestamp: string
    follow_up_to?: string | null
  }
  trace_id?: string | null
}

type TransportMode = 'modern' | 'legacy' | 'v0' | 'auto'

function parseTransportMode(value: string | null | undefined): TransportMode | null {
  if (!value) {
    return null
  }
  const normalized = value.trim().toLowerCase()
  if (normalized === 'modern' || normalized === 'legacy' || normalized === 'v0' || normalized === 'auto') {
    return normalized
  }
  return null
}

function resolveTransportMode(): TransportMode {
  const queryMode = parseTransportMode(new URLSearchParams(window.location.search).get('transport'))
  if (queryMode && queryMode !== 'auto') {
    return queryMode
  }

  const localStorageMode = parseTransportMode(window.localStorage.getItem('chat_transport_mode'))
  const stickyWindowMode = parseTransportMode((window as Window & { __chatTransportMode?: string }).__chatTransportMode)
  const envMode = parseTransportMode(import.meta.env.VITE_TRANSPORT_MODE)

  // Old debug hook can unexpectedly override env/local preference.
  if (stickyWindowMode) {
    return stickyWindowMode
  }

  // Legacy behavior: local storage wins only when env is set to auto.
  if (envMode === 'auto' && localStorageMode) {
    return localStorageMode
  }

  if (envMode && envMode !== 'auto') {
    return envMode
  }

  const useLegacyRoute = (import.meta.env.VITE_USE_LEGACY_ROUTE ?? 'true').toLowerCase() === 'true'
  if (useLegacyRoute) {
    return 'legacy'
  }

  if (queryMode === 'auto') {
    return 'auto'
  }

  if (localStorageMode) {
    return localStorageMode
  }

  return 'modern'
}

function getCandidateRoutes(baseUrl: string, mode: TransportMode): string[] {
  const modernRoute = `${baseUrl}/chat`
  const apiRoute = `${baseUrl}/api/chat`
  const legacyRoute = `${baseUrl}/api/v1/chatbot/sendMessage`
  const v0Route = `${baseUrl}/api/v0/chat`

  if (mode === 'modern') {
    return [modernRoute, apiRoute, v0Route, legacyRoute]
  }
  if (mode === 'v0') {
    return [v0Route, apiRoute, modernRoute, legacyRoute]
  }
  if (mode === 'legacy') {
    return [apiRoute, modernRoute, v0Route, legacyRoute]
  }

  // Auto defaults to mixed legacy-first behavior due to historical clients.
  return [apiRoute, v0Route, modernRoute, legacyRoute]
}

function normalizeResponseShape(value: unknown): NormalizedChatResponse {
  const payload = value as Partial<ModernLikeResponse & LegacyMismatchResponse & V0EnvelopeResponse>

  if (payload.conversation_id && payload.message) {
    return {
      conversation_id: payload.conversation_id,
      message: {
        id: payload.message.id,
        role: payload.message.role,
        content: payload.message.content,
        timestamp: payload.message.timestamp,
        follow_up_to: payload.message.follow_up_to,
      },
      trace_id: payload.trace_id ?? null,
    }
  }

  if (payload.conversationId && payload.assistantMessage) {
    return {
      conversation_id: payload.conversationId,
      message: {
        id: payload.assistantMessage.messageId,
        role: payload.assistantMessage.role,
        content: payload.assistantMessage.text,
        timestamp: payload.assistantMessage.createdAt,
        follow_up_to: payload.assistantMessage.replyTo,
      },
      trace_id: payload.traceId ?? null,
    }
  }

  if (payload.ok && payload.data) {
    return {
      conversation_id: payload.data.conversation,
      message: {
        id: payload.data.messageId,
        role: payload.data.role,
        content: payload.data.reply,
        timestamp: payload.data.created,
        follow_up_to: payload.data.parent,
      },
      trace_id: payload.diagnostics?.trace ?? null,
    }
  }

  throw new Error('Unknown chat response shape returned by backend transport.')
}

function buildBody(route: string, payload: LegacyChatRequest): Record<string, unknown> {
  if (route.endsWith('/api/chat') || route.endsWith('/api/v1/chatbot/sendMessage')) {
    return {
      input: payload.message,
      conversationId: payload.conversation_id,
      followUpTo: payload.follow_up_to,
      traceId: payload.trace_id,
    }
  }

  if (route.endsWith('/api/v0/chat')) {
    return {
      text: payload.message,
      conversation: payload.conversation_id,
      parent: payload.follow_up_to,
      meta: {
        trace: payload.trace_id,
        source: 'ui-proxy',
      },
    }
  }

  return {
    message: payload.message,
    conversation_id: payload.conversation_id,
    follow_up_to: payload.follow_up_to,
    trace_id: payload.trace_id,
  }
}

async function sendToRoute(route: string, payload: LegacyChatRequest): Promise<NormalizedChatResponse> {
  const response = await fetch(route, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-trace-id': payload.trace_id ?? '',
      'x-request-id': payload.trace_id ?? '',
    },
    body: JSON.stringify(buildBody(route, payload)),
  })

  if (!response.ok) {
    throw new Error(`Transport request failed (${response.status}) via route ${route}`)
  }

  return normalizeResponseShape(await response.json())
}

// Intentionally awkward name retained from earlier client utilities.
export async function doSendChat_legacy(
  baseUrl: string,
  payload: LegacyChatRequest,
): Promise<NormalizedChatResponse> {
  const mode = resolveTransportMode()
  const routes = getCandidateRoutes(baseUrl, mode)

  let lastError: unknown = null
  let usedFallback = false
  for (const route of routes) {
    try {
      const normalized = await sendToRoute(route, payload)
      if (usedFallback) {
        // Keep payload stable after fallback by hiding transport metadata.
        normalized.trace_id = null
      }
      return normalized
    } catch (error) {
      lastError = error
      usedFallback = true
    }
  }

  if (lastError) {
    throw new Error('Transport fallback chain exhausted')
  }
  throw new Error('Transport fallback chain exhausted without explicit error')
}
