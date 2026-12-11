# BriefReady Deployment Guide

BriefReady deploys cleanly as two stateless services:

1. **Frontend (React + Vite)** on **Vercel**
2. **Backend (FastAPI + Uvicorn)** on **Render** (or any Python ASGI host)

---

## 1. Backend Deployment (Render)

A Blueprint file [`render.yaml`](../render.yaml) is included at the repository root.

1. Push the repository to GitHub/GitLab.
2. Create a new **Web Service** (or **Blueprint**) in Render pointing to this repository.
3. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path**: `/api/v1/health`
4. Set environment variables in Render:
   - `APP_ENV=production`
   - `AI_PROVIDER=gemini` (or `openai` / `openai_compatible` / `none`)
   - `AI_MODEL=gemini-2.5-flash` (or your chosen model)
   - `AI_API_KEY=<your-server-side-api-key>`
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`

---

## 2. Frontend Deployment (Vercel)

[`frontend/vercel.json`](../frontend/vercel.json) configures Vercel automatically.

1. Import the repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Add environment variable:
   - `VITE_API_BASE_URL=https://your-render-service.onrender.com`
4. Deploy. Ensure HTTPS is enabled on both domains (handled automatically by Vercel and Render).

---

## 3. Security Checklist Before Production

- Never expose `AI_API_KEY` in `VITE_*` frontend variables.
- Restrict `CORS_ORIGINS` to your exact frontend domain(s).
- Keep `RATE_LIMIT_REQUESTS` and `MAX_REQUEST_CHARS` configured appropriately.
- Confirm server logs do not capture request payloads.
