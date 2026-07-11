from datetime import datetime
from typing import Optional, Literal

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    conversation_id: Optional[str] = None
    follow_up_to: Optional[str] = None
    trace_id: Optional[str] = None


class ChatMessage(BaseModel):
    id: str
    role: str
    content: str
    timestamp: datetime
    follow_up_to: Optional[str] = None


class ChatResponse(BaseModel):
    conversation_id: str
    message: ChatMessage
    trace_id: Optional[str] = None
    response_source: Literal["stub_engine"] = "stub_engine"


class LegacyChatRequest(BaseModel):
    # Legacy clients are not consistent: some send "message", some send "input".
    input: Optional[str] = None
    message: Optional[str] = None
    conversationId: Optional[str] = None
    followUpTo: Optional[str] = None
    traceId: Optional[str] = None


class LegacyAssistantMessage(BaseModel):
    messageId: str
    role: str
    text: str
    createdAt: datetime
    replyTo: Optional[str] = None


class LegacyChatResponse(BaseModel):
    conversationId: str
    assistantMessage: LegacyAssistantMessage
    traceId: Optional[str] = None


class V0ChatRequest(BaseModel):
    # Older proxy payload shape still seen in some archived integration tests.
    text: Optional[str] = None
    message: Optional[str] = None
    conversation: Optional[str] = None
    parent: Optional[str] = None
    meta: Optional[dict] = None


class V0ChatData(BaseModel):
    conversation: str
    reply: str
    role: str
    created: datetime
    messageId: str
    parent: Optional[str] = None


class V0ChatResponse(BaseModel):
    ok: bool = True
    data: V0ChatData
    diagnostics: Optional[dict] = None
