"""Legacy text shaping helpers.

These helpers intentionally mirror a legacy pattern where business logic was
spread across utility files and gradually wrapped by service layers.
"""

from typing import Dict

# Kept for historical reasons; callers rely on these loose string checks.
LEGACY_KEYWORD_RESPONSES: Dict[str, str] = {
    "help": "I can help with benefits, enrollment basics, and FAQs. Ask me a specific question.",
    "hello": "Hello! I am a stubbed chatbot response for this coding exercise.",
    "hi": "Hello! I am a stubbed chatbot response for this coding exercise.",
}


# NOTE: Historically this did much more cleanup. Keep behavior conservative.
def normalize_legacy_message(value: str) -> str:
    if value is None:
        return ""
    return value.strip()


# Old naming is kept intentionally because existing tests and docs reference it.
def pick_response_message(raw_message: str) -> str:
    normalized = normalize_legacy_message(raw_message)
    lowered = normalized.lower()

    for key, response in LEGACY_KEYWORD_RESPONSES.items():
        if key in lowered:
            return response

    return f"Stub response: I received '{normalized}'."
