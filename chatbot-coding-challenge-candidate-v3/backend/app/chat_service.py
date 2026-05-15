from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from .legacy_text_engine import pick_response_message
from .models import (
    ChatMessage,
    ChatRequest,
    ChatResponse,
    LegacyAssistantMessage,
    LegacyChatResponse,
    V0ChatData,
    V0ChatResponse,
)


# Small service layer that wraps old helper behavior.
def build_chat_response(request: ChatRequest, trace_id: Optional[str] = None) -> ChatResponse:
    conversation_id = request.conversation_id or str(uuid4())

    assistant_message = ChatMessage(
        id=str(uuid4()),
        role="assistant",
        content=pick_response_message(request.message),
        timestamp=datetime.now(timezone.utc),
        follow_up_to=request.follow_up_to,
    )

    return ChatResponse(conversation_id=conversation_id, message=assistant_message, trace_id=trace_id)


def build_legacy_response(chat_response: ChatResponse, trace_id: Optional[str] = None) -> LegacyChatResponse:
    return LegacyChatResponse(
        conversationId=chat_response.conversation_id,
        assistantMessage=LegacyAssistantMessage(
            messageId=chat_response.message.id,
            role=chat_response.message.role,
            text=chat_response.message.content,
            createdAt=chat_response.message.timestamp,
            replyTo=chat_response.message.follow_up_to,
        ),
        traceId=trace_id,
    )


def build_v0_response(chat_response: ChatResponse, trace_id: Optional[str] = None) -> V0ChatResponse:
    return V0ChatResponse(
        ok=True,
        data=V0ChatData(
            conversation=chat_response.conversation_id,
            reply=chat_response.message.content,
            role=chat_response.message.role,
            created=chat_response.message.timestamp,
            messageId=chat_response.message.id,
            # v0 historically did not preserve parent linkage consistently.
            parent=None,
        ),
        diagnostics={"trace": trace_id, "version": "v0"},
    )
