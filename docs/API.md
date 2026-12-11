# BriefReady API Documentation

Interactive OpenAPI / Swagger docs are automatically served by FastAPI at `/docs` and `/redoc`.

## Base URL

- Local Development: `http://localhost:8000`
- All endpoints are under `/api/v1`.

---

## `GET /api/v1/health`

Returns service readiness, active schema/rule dictionary versions, and whether an AI provider key is configured (without exposing secrets).

### Example Response (`200 OK`)

```json
{
  "status": "ok",
  "app_name": "BriefReady API",
  "version": "1.0.0",
  "schema_version": "1.0",
  "ai_configured": false,
  "ai_provider": "none",
  "vague_dict_version": "1.0.0",
  "checklist_version": "1.0.0"
}
```

---

## `POST /api/v1/analyze`

Analyses an informal client request synchronously and statelessly.

### Request Body

```json
{
  "request_text": "Build a modern e-commerce website quickly.",
  "project_type_hint": "ecommerce"
}
```

- `request_text` (string, required): Non-empty text up to `MAX_REQUEST_CHARS` (default `10000`).
- `project_type_hint` (enum, optional, default `"auto"`): `"auto"` | `"website"` | `"ecommerce"` | `"mobile_app"` | `"general_software"`.

### Status Codes

- `200 OK`: Structured analysis returned (`project_type`, `findings`, `questions`, `brief`, `deliverables`, `rule_scan`, `meta`, and `discovery` snapshot containing archetype blueprint, initial detected features, next-level recommendations, 6-domain completeness score, and scope estimation).
- `400 Bad Request`: Empty or invalid text.
- `413 Payload Too Large`: Request exceeds character or byte size limit.
- `429 Too Many Requests`: Rate limit exceeded (includes `Retry-After` header).

---

## `POST /api/v1/brief/generate`

Generates the updated structured Final Project Brief combining original confirmed requirements with explicitly selected and custom client answers, keeping unanswered and `not_decided` items marked `"To be confirmed"` and omitting `Payment Requirements` when irrelevant.

### Request Body

```json
{
  "request_text": "Develop a student management system.",
  "project_type": "general_software",
  "project_type_label": "General Software",
  "project_type_reason": "Detected from explicit signals in request (management system).",
  "domain_context": "education_management",
  "findings": [],
  "questions": [],
  "deliverables": []
}
```

### Validation & Response

- `200 OK`: Returns `{ "brief": { ... }, "deliverables": [ ... ], "summary": { "total_requirements", "confirmed_requirements", "answered_questions", "remaining_questions" } }`.
- `422 Unprocessable Entity`: Rejects questions marked `"answered"` with empty `selected_options` and empty `custom_answer`.

---

## `POST /api/v1/export/pdf`

Generates an in-memory PDF from the client-reviewed brief, questions, and deliverables without storing any data on disk.

### Request Body

```json
{
  "project_type_label": "Website",
  "banner": "DRAFT — REVIEW BEFORE SHARING",
  "sections": [],
  "questions": [],
  "deliverables": []
}
```

### Response

- `200 OK` with `Content-Type: application/pdf` and `Cache-Control: no-store`.

---

## `GET /api/v1/features/catalog`

Returns the structured Universal Feature Library (`Categories A–J`) and project archetypes without persisting user data.

- `200 OK`: Returns `{ "version", "categories", "features", "archetypes" }`.

---

## `POST /api/v1/features/recommend`

Computes dynamic multi-level next-level feature recommendations, missing prerequisite dependency alerts, incompatible combination alerts, 6-domain project completeness score, and technical scope/estimation from current selections.

- `200 OK`: Returns `{ "recommendations", "missing_dependencies", "incompatibilities", "completeness", "scope_estimation" }`.

---

## `POST /api/v1/features/custom-analyze`

Analyses a user-entered custom feature name and description, returning inferred prerequisite dependencies and related library feature IDs.

- `200 OK`: Returns `{ "id", "name", "description", "category", "complexity", "inferred_dependencies", "related_feature_ids" }`.

---

## `POST /api/v1/discovery/report`

Generates the 19-section Client Final Requirement Report combining confirmed client statements, selected library and custom features, clarified answers, technical architecture, open pending clarifications, and indicative timeline estimation.

- `200 OK`: Returns `{ "report", "completeness", "scope_estimation" }`.
