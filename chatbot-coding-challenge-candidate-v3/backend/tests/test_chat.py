from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_chat_help_rule() -> None:
    response = client.post("/chat", json={"message": "help me please"}, headers={"x-trace-id": "trace-test-1"})
    assert response.status_code == 200

    payload = response.json()
    assert payload["conversation_id"]
    assert payload["message"]["role"] == "assistant"
    assert "I can help" in payload["message"]["content"]
    assert payload["trace_id"] == "trace-test-1"
    assert response.headers["x-trace-id"] == "trace-test-1"


def test_chat_echo_stub() -> None:
    response = client.post("/chat", json={"message": "What is my status?"})
    assert response.status_code == 200
    assert "Stub response:" in response.json()["message"]["content"]


def test_api_chat_endpoint_still_supported() -> None:
    response = client.post(
        "/api/chat",
        json={"input": "hello from old client", "conversationId": "legacy-conv-1"},
        headers={"x-trace-id": "trace-legacy-1"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["conversationId"] == "legacy-conv-1"
    assert payload["assistantMessage"]["role"] == "assistant"
    assert payload["traceId"] == "trace-legacy-1"


def test_api_chat_legacy_alias_still_supported() -> None:
    response = client.post(
        "/api/v1/chatbot/sendMessage",
        json={"input": "hello from old client", "conversationId": "legacy-conv-2"},
        headers={"x-trace-id": "trace-legacy-2"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["conversationId"] == "legacy-conv-2"
    assert payload["assistantMessage"]["role"] == "assistant"


def test_v0_chat_endpoint_is_supported_with_proxy_shape() -> None:
    response = client.post(
        "/api/v0/chat",
        json={"text": "hello from v0", "conversation": "v0-conv-1", "meta": {"trace": "trace-v0-1"}},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["ok"] is True
    assert payload["data"]["conversation"] == "v0-conv-1"
    assert payload["data"]["role"] == "assistant"
    assert payload["diagnostics"]["trace"] == "trace-v0-1"


def test_trace_query_param_overrides_header() -> None:
    response = client.post(
        "/chat?trace=query-trace-1",
        json={"message": "help me please"},
        headers={"x-trace-id": "header-trace-1"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["trace_id"] == "query-trace-1"
