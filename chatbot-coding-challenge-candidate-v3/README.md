# Chatbot Coding Starter

Minimal starter application for a React + FastAPI chatbot project.

## Stack
- Frontend: React + TypeScript (Vite)
- Backend: FastAPI (Python)
- Tests: `pytest` (backend), `vitest` (frontend)

## Project Structure
- `frontend/` React chat app
- `backend/` FastAPI service with stubbed chat behavior
- `scripts/` helper scripts for local setup/run/test

## Quick Start (Local)
1. Run setup:
   ```bash
   ./scripts/setup.sh
   ```
2. Start backend (terminal 1):
   ```bash
   ./scripts/run-backend.sh
   ```
3. Start frontend (terminal 2):
   ```bash
   ./scripts/run-frontend.sh
   ```
4. Open [http://localhost:5173](http://localhost:5173)

No API key or external service is required for this starter.

## Test
```bash
./scripts/test.sh
```

## API
- `GET /health` -> status check
- `POST /chat` -> stubbed assistant response
- `POST /api/chat` -> external API path
- `POST /api/v1/chatbot/sendMessage` -> older compatibility alias
- `POST /api/v0/chat` -> oldest compatibility path (proxy-era envelope)

## Frontend Transport Notes
- The frontend defaults to legacy-first behavior.
- In most local cases, setting `VITE_USE_LEGACY_ROUTE=false` should force modern route usage.
- Restart frontend dev server after changing env values.

Sample request:
```json
{
  "message": "help me",
  "conversation_id": null
}
```
