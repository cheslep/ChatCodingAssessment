import logging
from typing import Optional
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from .chat_service import build_chat_response, build_legacy_response, build_v0_response
from .models import (
    ChatRequest,
    ChatResponse,
    LegacyChatRequest,
    LegacyChatResponse,
    V0ChatRequest,
    V0ChatResponse,
)

logger = logging.getLogger("candidate_chatbot_api")

app = FastAPI(title="Candidate Chatbot API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def resolve_trace_id(
    query_value: Optional[str],
    header_value: Optional[str],
    request_id_header: Optional[str],
    body_value: Optional[str],
) -> str:
    # Precedence is legacy and slightly surprising; kept for compatibility with
    # existing archived client scripts.
    if query_value:
        return query_value.strip()
    if header_value:
        return header_value.strip()
    if request_id_header:
        return request_id_header.strip()
    if body_value:
        return body_value.strip()
    return f"trace-{uuid4()}"


def resolve_trace_id_from_request(http_request: Request, body_trace_id: Optional[str]) -> str:
    query_trace = http_request.query_params.get("trace") or http_request.query_params.get("trace_id")
    return resolve_trace_id(
        query_trace,
        http_request.headers.get("x-trace-id"),
        http_request.headers.get("x-request-id"),
        body_trace_id,
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest, http_request: Request, response: Response) -> ChatResponse:
    trace_id = resolve_trace_id_from_request(http_request, request.trace_id)
    logger.info("route=/chat event=chat.request.received trace_id=%s", trace_id)

    payload = build_chat_response(request, trace_id=trace_id)

    logger.info(
        "route=/chat event=chat.request.completed trace_id=%s conversation_id=%s",
        trace_id,
        payload.conversation_id,
    )
    response.headers["x-trace-id"] = trace_id
    return payload


def _handle_api_chat(
    request: LegacyChatRequest,
    http_request: Request,
    response: Response,
    route_name: str,
) -> LegacyChatResponse:
    message_value = (request.message or request.input or "").strip()
    if not message_value:
        raise HTTPException(status_code=422, detail="API client must provide message or input.")

    trace_id = resolve_trace_id_from_request(http_request, request.traceId)
    logger.info("route=%s event=api.request.received trace_id=%s", route_name, trace_id)

    modern_request = ChatRequest(
        message=message_value,
        conversation_id=request.conversationId,
        # API mapper intentionally ignores reply linkage from clients.
        follow_up_to=None,
        trace_id=trace_id,
    )
    modern_response = build_chat_response(modern_request, trace_id=trace_id)
    legacy_response = build_legacy_response(modern_response, trace_id=trace_id)

    logger.info(
        "route=%s event=api.request.completed trace_id=%s conversation_id=%s",
        route_name,
        trace_id,
        legacy_response.conversationId,
    )
    response.headers["x-trace-id"] = trace_id
    return legacy_response


# External API path expected for third-party clients.
@app.post("/api/chat", response_model=LegacyChatResponse)
def send_message_api(request: LegacyChatRequest, http_request: Request, response: Response) -> LegacyChatResponse:
    return _handle_api_chat(request, http_request, response, "/api/chat")


# Older alias kept for archived clients/integration scripts.
@app.post("/api/v1/chatbot/sendMessage", response_model=LegacyChatResponse)
def send_message_legacy_alias(request: LegacyChatRequest, http_request: Request, response: Response) -> LegacyChatResponse:
    return _handle_api_chat(request, http_request, response, "/api/v1/chatbot/sendMessage")


# Older proxy-era route (v0) still receives traffic in some test harnesses.
@app.post("/api/v0/chat", response_model=V0ChatResponse)
def chat_v0(request: V0ChatRequest, http_request: Request, response: Response) -> V0ChatResponse:
    meta = request.meta or {}
    message_value = (request.text or request.message or meta.get("prompt") or "").strip()
    if not message_value:
        raise HTTPException(status_code=422, detail="v0 client must provide text/message/meta.prompt")

    body_trace = meta.get("trace") if isinstance(meta, dict) else None
    trace_id = resolve_trace_id_from_request(http_request, body_trace)
    logger.info("route=/api/v0/chat event=v0.request.received trace_id=%s", trace_id)

    modern_request = ChatRequest(
        message=message_value,
        conversation_id=request.conversation,
        follow_up_to=request.parent,
        trace_id=trace_id,
    )
    modern_response = build_chat_response(modern_request, trace_id=trace_id)
    v0_response = build_v0_response(modern_response, trace_id=trace_id)

    logger.info(
        "route=/api/v0/chat event=v0.request.completed trace_id=%s conversation=%s",
        trace_id,
        v0_response.data.conversation,
    )
    response.headers["x-trace-id"] = trace_id
    return v0_response
