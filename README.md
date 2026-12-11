# BriefReady

**Never Assume. Always Clarify.**

> Turning unclear client requests into clear, evidence-based project briefs.

BriefReady is an individual hackathon product created by **Neeraj Rai** for freelancers, independent developers, student developers, and small engineering teams. Instead of letting an AI guess missing requirements, BriefReady enforces a strict verification boundary:

**AI PROPOSES. CODE VERIFIES. HUMANS DECIDE.**

---

## Key Capabilities

- **Three-State Requirement Classification**:
  - **Confirmed (Green)**: Backed by an exact, backend-verified contiguous span in the client request with no unresolved vague terms.
  - **Unclear (Amber)**: Subjective, incomplete, or vague wording (`modern`, `quickly`, `like Uber`, `simple`, `scalable`, `ASAP`, etc.) needing measurable clarification.
  - **Missing (Red)**: Critical decisions uncovered on the project-specific checklist (`Website`, `E-Commerce`, `Mobile Application`, or `General Software`), labelled `"Not specified in the original request."` with zero fabricated evidence.
- **9-Step Verification Pipeline**:
  1. Input Guard (Unicode `NFKC` normalisation, unsafe control-char stripping, character limits, prompt-injection isolation)
  2. Deterministic Rule Scan (versioned `vague_terms.json`, dates, numbers, tech, integrations, explicit features, domain specialization)
  3. Configurable Structured AI Extraction (Gemini or OpenAI-compatible JSON mode, server-side keys only)
  4. Pydantic Schema Validation (with 1 controlled retry and deterministic Rule-Only Fallback)
  5. Evidence Verification (backend-computed character offsets `[start_char, end_char]` — LLM offsets are never trusted)
  6. Deterministic Status Gate (LLM cannot override Confirmed vs Unclear status)
  7. Dynamic Missing Decision Detection (`project_checklists.json` + `domain_context.py`)
  8. Interactive Option-Driven Clarification Questions (`HIGH`, `MEDIUM`, `LOW` — single/multi-select options, `"Other"` custom text, `"Not decided yet"`, live progress bar, edit/reopen/reorder)
  9. Confirmed-Only & Final Project Brief Generator (`POST /api/v1/brief/generate`, `DRAFT — REVIEW BEFORE SHARING`) & Interactive Deliverables Checklist
- **Evidence Highlighting System**: Click any finding to highlight its exact verified span inside the original request alongside its deterministic status rationale and linked question.
- **Human Control & Edit Preservation**: Edit finding titles, explanations, classifications, questions, brief sections, and deliverables; manually edited brief sections are preserved when findings change.
- **Requirement Discovery Platform (`Feature Library` + `Saved Requirements`)**:
  - **Modern Colorful Light SaaS Architecture**: Sidebar navigation (*Dashboard, New Project, My Projects, Requirement Analysis, Feature Library, Saved Requirements, Settings*) built on a crisp pastel light palette (`#F6F7FB`, `#FFFFFF`, `#4F6BED`, `#8064D8`, `#159D91`, `#E99A42`, `#D96B9B`, `#399B70`), circular completeness rings, and responsive breakpoints down to 360px mobile.
  - **3-Pane Interactive Feature Discovery**: Left color-coded category navigation (*Authentication, User Management, Dashboard, Payments, E-commerce, Communication, AI & Automation, Security, Analytics, Integrations, Notifications, Other Features*), center pastel feature cards (`+ Add Feature` -> `✓ Selected`) + soft purple Smart Next-Level Recommendations panel, soft blue right Selected Features & Completeness rail, and an **Add Custom Feature** modal with category assignment and dependency inference.
  - **Smart Requirement Completeness Score**: Circular gauge + color-coded domain breakdown across Core Features, User Management, Payment System, Security, Notifications, and Admin Management.
  - **Project Summary & 19-Section Report**: Pastel KPI tiles, interactive Selected Features cards, Missing & Recommended panels, technical stack blueprint, and an editable 19-section Report (`.md`, Shareable Summary, PDF export, and browser-local project cards in `My Projects`).
- **Stateless Privacy**: No authentication, no database, no server-side persistence or request logging, and stateless in-memory PDF export (`POST /api/v1/export/pdf`).

---

## Repository Structure

```text
BriefReady/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, security headers, size & rate limits
│   │   ├── api/routes.py        # GET /api/v1/health, POST /api/v1/analyze, POST /api/v1/export/pdf
│   │   ├── config/settings.py   # Environment-based configuration
│   │   ├── schemas/analysis.py  # Pydantic v2 contracts
│   │   ├── ai/                  # LLM provider abstraction (Gemini, OpenAI-compatible) + retry
│   │   ├── validators/          # Input guard, NFKC evidence verifier, deterministic status gate
│   │   ├── rules/               # Versioned JSON dictionaries, rule scanner, checklist evaluator, rule extractor
│   │   ├── composer/            # Prioritised question generator, confirmed-only brief & deliverables composer
│   │   ├── discovery/           # Feature library A-J, archetypes, recommendation graph, completeness, 19-section report
│   │   └── services/            # Pipeline orchestrator & stateless PDF export
│   ├── tests/                   # Automated pytest suite (65 tests across 30+ evaluation scenarios)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/          # Sidebar, TopBar, ToastContainer, CircularProgressRing, StatusBadge, ClarificationProgressBar
│   │   ├── features/            # dashboard, projects, analysis, discovery, evidence, questions, brief, deliverables, settings
│   │   ├── hooks/               # useBriefReadyWorkspace central state & API orchestration
│   │   ├── services/api.ts      # Typed API client
│   │   ├── types/analysis.ts    # TypeScript contracts
│   │   ├── utils/               # Demo examples & edit-preserving brief sync
│   │   └── test/                # Vitest + Testing Library component tests
│   ├── package.json
│   └── vercel.json
├── docs/                        # Architecture, API, Deployment, Demo Script, Test Report
├── .env.example
├── render.yaml
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive FastAPI docs: `http://localhost:8000/docs`

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://localhost:8000`.

---

## Environment Variables

Copy `.env.example` to `.env` in `backend/` (or configure platform environment variables in Render / Vercel):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `APP_ENV` | `development` | Application environment |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `MAX_REQUEST_CHARS` | `10000` | Maximum client request character limit |
| `MAX_REQUEST_BODY_BYTES` | `65536` | HTTP request payload size limit |
| `RATE_LIMIT_REQUESTS` | `30` | Max POST requests per window per client IP |
| `RATE_LIMIT_WINDOW_SECONDS` | `60` | Rate limiter window in seconds |
| `AI_PROVIDER` | `gemini` | `gemini`, `openai`, `openai_compatible`, or `none` |
| `AI_API_KEY` | *(empty)* | Server-side LLM key. When empty, runs in **Rule-Only Fallback Mode** |
| `AI_MODEL` | `gemini-2.5-flash` | Model name for configured provider |
| `AI_BASE_URL` | *(empty)* | Optional custom base URL for OpenAI-compatible endpoints |
| `AI_TIMEOUT_SECONDS` | `15` | Upstream AI request timeout |
| `VITE_API_BASE_URL` | `http://localhost:8000` | Frontend build-time backend URL (set on Vercel for production) |

> **Honest Fallback Disclosure**: When no `AI_API_KEY` is configured or an upstream AI call fails, BriefReady runs in deterministic **Rule-Only mode** and clearly labels the results `"Rule-only analysis — AI extraction unavailable."`

---

## Running Tests

### Backend (`pytest`)
```bash
cd backend
./.venv/Scripts/python -m pytest -v
```

### Frontend (`vitest` + production build)
```bash
cd frontend
npm test
npm run build
```

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Test & Evaluation Report](docs/TEST_REPORT.md)
- [Deployment Guide (Vercel + Render)](docs/DEPLOYMENT.md)
- [Hackathon Demo Script](docs/DEMO_SCRIPT.md)

---

## AI Tooling & Service Disclosure

Per hackathon engineering rules:
- Application architecture, deterministic verification logic, UI implementation, tests, and documentation were developed with AI-assisted coding support and verified directly by executing backend pytest suites, frontend Vitest tests, production Vite/TypeScript builds, and live browser E2E verification.
- Optional live LLM extraction supports Google Gemini or OpenAI-compatible APIs via server-side environment variables; when configured, client request text is processed through the chosen provider according to that provider's retention terms. No live API key was bundled with this repository, so live provider HTTP calls are verified via mocked transport tests while local execution runs in verified Rule-Only mode unless `AI_API_KEY` is supplied.
