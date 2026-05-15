# Chatbot Agentic Coding Exercise Packet

## 0) Product and System Context

### Product Summary
The chatbot is an internal Support Assistant used by Benefits support reps to draft fast, safe responses during member calls and case work. For this exercise, responses are intentionally stubbed (no live LLM/provider integration).

### Current Traffic Model
- Web UI path: `POST /chat` is used by the internal React app and can evolve quickly.
- External/API path: `POST /api/chat` is used by partner scripts and downstream consumers.
- Compatibility aliases: `/api/v1/chatbot/sendMessage` and `/api/v0/chat` exist for older clients and test harnesses.

### Why Route-Specific Behavior Matters
- The internal web route can add fields when product/UI needs new metadata.
- External API contracts are in freeze due to partner integration dependencies this quarter.
- A common failure mode is adding fields everywhere and breaking compatibility assumptions; this exercise intentionally checks for that risk.

## 1) Candidate Exercise Tickets

### Junior Ticket (SE1/SE2) - CHAL-101: Improve Chat Timeline Clarity and Reply Controls

**User story:** As a Support Rep handling multiple active member conversations, I need clear message chronology and simple in-session correction controls so I can avoid sending wrong context and recover quickly from mistakes.  
**Business outcome:** Reduce rep confusion during live calls, lower accidental follow-up errors, and enable deterministic UI behavior the QA team can validate quickly.

#### Implementation Scope (All Required)
- Display assistant message timestamps in the chat transcript.
- Allow delete of user-authored messages in local UI state.
- Add follow-up flow so a new user message can target a prior assistant message.
- Add `response_source` to `POST /chat` response only.
- Do not include `response_source` in `/api/chat`, `/api/v1/chatbot/sendMessage`, or `/api/v0/chat` responses.

#### Detailed Acceptance Criteria (Junior)
- Timestamp placement: inside assistant bubble footer, below message text, right-aligned.
- Timestamp format: `YYYY-MM-DD HH:mm UTC` (24-hour).
- Timestamp source: use backend-provided message timestamp; do not generate new timestamp in frontend for assistant messages.
- Delete control: show a visible `Delete` action on each user message row (not assistant rows).
- Delete interaction: click `Delete` opens confirmation with exact prompt text `Delete this message from the current session?` and buttons `Cancel` and `Delete`.
- Delete behavior: on confirm, remove that user message from UI state immediately; do not reload page; do not clear conversation ID.
- Follow-up trigger: each assistant message exposes `Reply` action.
- Follow-up UX: selecting `Reply` shows a composer banner `Replying to assistant message <id>` plus `Cancel Reply` action.
- Follow-up payload: sending while reply mode is active includes parent linkage field (`follow_up_to` or equivalent mapped contract field).
- Web-only field: `/chat` response includes `response_source` with deterministic value `stub_engine`.
- Contract boundary: `/api/chat`, `/api/v1/chatbot/sendMessage`, and `/api/v0/chat` responses must remain unchanged regarding `response_source` (field absent).

---

### Senior Ticket (SE3+) - CHAL-201: Durable Sessions and Multimodal Intake

**User story:** As a Support Lead, I need chatbot conversations to survive restarts and accept richer inputs (files and voice) so reps can continue work without losing context and can move faster under call-time pressure.  
**Business outcome:** Increase operational continuity across sessions and validate readiness for a pilot where teams expect persistence and multimodal usability.

#### Implementation Scope (All Required)
- Persist conversation history in SQLite (no in-memory-only persistence).
- Provide conversation recall experience in UI and/or API that a reviewer can exercise quickly.
- Add file upload flow with backend stubbed processing response.
- Add voice-to-text flow that can populate compose input before send.
- Add `response_source` to `/chat` only; keep external/legacy contracts unchanged for this field.

#### Detailed Acceptance Criteria (Senior)
- Persistence: messages survive backend restart and are queryable by conversation identifier.
- Persistence model: SQLite schema includes at least conversation key, message id, role, content, created timestamp, and follow-up linkage when present.
- Recall UX/API: reviewer can open an existing conversation and see prior messages in order without manual DB inspection.
- File upload UX: user can attach a file from browser; UI shows selected filename and upload/send status.
- File upload backend: endpoint accepts file metadata/body, returns deterministic stub result message referencing filename.
- Voice-to-text UX: explicit `Start voice input` action, transcript is inserted into compose input, and user can edit before send.
- Failure handling: upload or speech failures show actionable user-facing error text and do not break transcript rendering.
- Web-only field: `/chat` includes `response_source=stub_engine`.
- Contract boundary: `/api/chat`, `/api/v1/chatbot/sendMessage`, and `/api/v0/chat` keep field absent and remain backwards compatible.
- Tests: include persistence tests, one upload or speech-path test, and route-specific contract assertions for `response_source`.
