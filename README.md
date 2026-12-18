# Contract Q&A Workspace

A local full-stack web app for reviewing commercial agreements. Upload a lease or vendor
agreement, get an AI-generated overview of the key terms, correct anything the AI misread,
and ask follow-up questions about that one document in a side-by-side chat.

**Stack:** React (Vite) · Node.js + Express · MySQL · Google Gemini 

## Features

- **Left panel: document history.** Upload PDF or TXT files (up to 10 MB). Every document is listed
  with its status. Selecting one loads its saved overview and chat, and the selection survives a refresh.
- **Center panel: editable overview.** Parties, effective and end dates, base monthly rent, currency,
  annual escalation, renewal terms and a summary, extracted by Gemini. Every field can be edited and
  saved. There is also a preview tab with the original file, and a regenerate button.
- **Right panel: document chat.** Questions are answered from the selected document only. Multi-year
  cost questions use a custom JavaScript calculator tool, so the model never does arithmetic itself.
- **Error handling.** Rate limits, timeouts, bad files and a stopped backend all produce readable
  messages instead of crashes.

## Requirements

- Node.js 20 or newer
- MySQL 8 (running locally)
- Gemini API key

## Local setup

### 1. Clone and install

```bash
git clone https://github.com/roshanpathak07/contract-qa-workspace.git
cd contract-qa-workspace

cd backend
npm install
cd ../frontend
npm install
cd ..
```

### 2. Configure the backend

```bash
cd backend
cp .env.example .env
```

Open `backend/.env` and fill in:

| Variable | Meaning |
|---|---|
| `PORT` | Backend port (default `5000`) |
| `DB_HOST`, `DB_PORT` | MySQL host and port (default `localhost`, `3306`) |
| `DB_USER`, `DB_PASSWORD` | Your MySQL login |
| `DB_NAME` | Database name (default `contract_workspace`) |
| `GEMINI_API_KEY` | The key from the assignment brief |
| `GEMINI_MODEL` | Model name (default `gemini-3.1-flash-lite`) |

`.env` is git-ignored. Only the blank `.env.example` is committed. Do not use quotes around values.

### 3. Create the database

```bash
npm run db:init
```

This creates the database if it does not exist and runs `backend/src/db/schema.sql`. It is safe to
run more than once. Expected output:

```
Database "contract_workspace" is ready. Tables:
 - chat_messages
 - documents
 - overviews
```

### 4. Run the app

Use two terminals.

```bash
# Terminal 1: backend on http://localhost:5000
cd backend
npm run dev
```

```bash
# Terminal 2: frontend on http://localhost:5173
cd frontend
npm run dev
```

Open http://localhost:5173. The header shows green badges when the server, database and AI key
are all working.

### 5. Try it

Two fictional test agreements are in `samples/`:

- `sample-lease-acme.pdf`: a 5-year commercial lease, $4,500/month, 3% annual increase.
  Try: "What is the total base rent over the 5 year initial term?" (expected: $286,693.32)
- `sample-vendor-northwind.pdf`: a 3-year vendor services agreement, $2,800/month, 5% annual increase.
  Try: "What is the total fee over the 3 year initial term?" (expected: $105,924.00)
- `sample-lease.pdf`: a blank lease template full of `[NAME]` placeholders. It is useful for checking
  that the AI returns empty values instead of inventing them.

Both generated samples can be recreated with `npm run sample:lease` and `npm run sample:vendor`
inside `backend/`.

### Tests

```bash
cd backend
npm test
```

Unit tests cover the cost calculator and the retrieval code. They need no database or API key.

## Architecture overview

### Tech choices

- **React with Vite** for the frontend because it starts fast and needs little setup. The Vite dev
  server proxies `/api` to the backend, so the code never hardcodes a backend URL.
- **Express** for the backend, split into routes (HTTP handling) and services (the logic), so the
  AI, retrieval and calculator code can be tested without a server.
- **MySQL** with three tables: `documents` (file info and extracted text), `overviews` (one row per
  document, with an `is_edited` flag) and `chat_messages` (every row carries a `document_id`).
  Foreign keys use `ON DELETE CASCADE`, so deleting a document removes everything tied to it.
  Money is stored as `DECIMAL`, not floating point.
- **Gemini through the official `@google/genai` SDK.** Every call goes through one helper
  (`services/gemini.js`) that adds a 60-second timeout, retries rate limits and temporary outages
  twice with a growing delay, and turns raw API errors into short messages safe to show the user.
  The API key is only ever read on the server.

### How data flows across the three panels

1. **Upload (left panel).** The browser sends the file to `POST /api/documents`. The server checks the
   type and size, extracts the text (`pdf-parse`), saves the original file and a database row, and
   returns the document. The frontend then calls `POST /api/documents/:id/overview` and shows an
   "Analyzing" badge until it finishes.
2. **Overview (center panel).** Gemini is asked for the key terms as JSON that must match a response
   schema. The prompt tells it to use only what the document states and to return `null` otherwise.
   The server cleans and range-checks every field before saving. The rent amount comes back with its
   period (monthly, annual, quarterly), and JavaScript converts it to a monthly figure, so the model
   does no arithmetic. The user can then edit any field. `PUT /api/documents/:id/overview` validates
   again on the server and sets `is_edited`.
3. **Chat (right panel).** `POST /api/documents/:id/chat` loads that one document, chooses the text
   to send (the whole document if it is short, otherwise the top BM25-ranked chunks), adds the saved
   overview including the user's corrections, and adds the last ten messages for context. The
   instructions say the user's confirmed details win over the raw text. The question and answer are
   saved only after the model succeeds, so a failed call leaves no half-finished conversation.
   Because every query filters on the document id in the URL, one document's chat can never leak
   into another's.
4. **Switching documents.** Selecting a document in the left panel changes the shared selection in
   `App.jsx`. The center and right panels reload their own data from the API for that document, so
   saved overviews and chats appear immediately, including after a browser refresh.

### How the LLM is connected to custom JavaScript

Language models make arithmetic mistakes on multi-year cost questions, so the chat gives Gemini a
function tool named `calculate_rent_projection`. When a question needs a total or a year-by-year
figure, the model returns a function call with the number of years (and optionally a different rent
or escalation for what-if questions). The server runs `services/costCalculator.js`, which works in
whole cents to avoid floating-point drift, and sends the result back to the model. The model only
words the final answer. If the model omits the rent or escalation, the saved (possibly corrected)
overview values are used. The calculator is plain JavaScript with unit tests, checked against
hand-calculated numbers, and invalid input becomes an error message the model can read and explain.

## API reference

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Server, database and AI-key status |
| GET | `/api/documents` | List documents |
| POST | `/api/documents` | Upload a file (form field `file`) and extract its text |
| GET | `/api/documents/:id` | One document |
| GET | `/api/documents/:id/file` | The original file (used by the preview) |
| DELETE | `/api/documents/:id` | Delete a document, its overview, its chat and the stored file |
| GET | `/api/documents/:id/overview` | Saved overview |
| POST | `/api/documents/:id/overview` | Generate (or regenerate) the overview with Gemini |
| PUT | `/api/documents/:id/overview` | Save the user's corrections |
| GET | `/api/documents/:id/chat` | Saved chat messages |
| POST | `/api/documents/:id/chat` | Ask a question (`{ "message": "..." }`) |
| DELETE | `/api/documents/:id/chat` | Clear the chat |

## Assumptions and limitations

- **Text-based files only.** PDFs must contain selectable text. Scanned or image-only PDFs are
  rejected with a clear message, because there is no OCR step.
- **Keyword retrieval instead of embeddings.** Documents under about 12,000 characters are sent to
  the model whole. Longer ones are split into overlapping chunks and ranked with BM25, and the best
  chunks are sent. This keeps the project dependency-light, but it can miss a clause that is worded
  very differently from the question.
- **Base rent only.** The calculator covers base rent with a fixed yearly percentage increase. Taxes,
  fees and other charges are not included, and the answer says so.
- **Escalation is applied annually.** Each year's monthly rent is the previous year's monthly rent
  times (1 + percent), rounded to the cent.
- **Regenerating overwrites edits.** The UI asks for confirmation first.
- **No login.** This is a local single-user tool, as the brief describes. CORS only allows
  `http://localhost:5173`.
- **Model choice.** `gemini-2.5-flash` returned "no longer available to new users" for the provided
  key, so the default is `gemini-3.1-flash-lite`. It can be changed in `.env` without touching code.

## Project structure

```
backend/
  src/
    app.js, server.js        Express app and entry point
    db/                      schema.sql and the MySQL connection pool
    middleware/upload.js     multer upload rules (type and size limits)
    routes/                  health, documents, overview, chat
    services/                gemini, overviewService, chatService,
                             retrieval, costCalculator, textExtractor
  scripts/                   db init, sample generators, Gemini test helpers
  tests/                     unit tests
frontend/
  src/
    App.jsx                  top-level state (documents, selection)
    api.js                   all backend calls
    components/              DocumentList, OverviewPanel, ChatPanel, ErrorBoundary
samples/                     test agreements
```
