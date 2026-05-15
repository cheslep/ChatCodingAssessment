import { doSendChat_legacy } from './legacyChatApi'

export type ChatRequest = {
  message: string
  conversationId?: string | null
  followUpTo?: string | null
  traceId?: string | null
}

export type ChatResponse = {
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

export async function postChatMessage(baseUrl: string, request: ChatRequest): Promise<ChatResponse> {
  return doSendChat_legacy(baseUrl, {
    message: request.message,
    conversation_id: request.conversationId,
    follow_up_to: request.followUpTo,
    trace_id: request.traceId,
  })
}
