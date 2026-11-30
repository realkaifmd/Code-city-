# 🏙️ Code City

**Every codebase has a city. It's time to explore yours.**

Code City turns any GitHub repository into an explorable 3D cyber city. Files become buildings, folders become districts, and imports become glowing roads, so you can understand an unfamiliar codebase by walking through it.

<!-- Add a screenshot or GIF here: ![Code City](docs/demo.gif) -->

## Features

- **Code-to-city:** building height and color show complexity and health
- **Dependency roads:** see what depends on what, with animated data streams
- **Code health:** high complexity, duplication, tight coupling, missing tests, unused files
- **Git time machine:** scrub through commits and watch the city grow
- **AI assistant:** ask questions; referenced buildings light up (Google Gemini)
- **Architecture map:** modules, layers, circular dependencies and bottlenecks
- **Repository comparison:** diff two repos or branches in the city
- **Saved cities and background analysis:** SQLite or PostgreSQL, optional Celery
- **Analytics dashboard**, searchable file explorer, orbit and walk modes

## Tech stack

React, Vite, Tailwind CSS, Three.js, React Three Fiber · FastAPI, SQLAlchemy, Python AST · GitHub REST API · Google Gemini API · SQLite / PostgreSQL · Celery (optional)

## Run locally

**Backend** (Python 3.10+)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows  (Mac/Linux: source .venv/bin/activate)
python -m pip install -r requirements.txt -r requirements-extra.txt
copy .env.example .env        # Mac/Linux: cp .env.example .env
python -m uvicorn app.main:app --reload --port 8000
```

**Frontend** (Node 18+)
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and enter a repository such as `pallets/flask`.

## Configuration (`backend/.env`)

| Variable | Purpose |
|---|---|
| `GITHUB_TOKEN` | Optional. Raises GitHub rate limits and allows private repos |
| `GEMINI_API_KEY` | Enables the AI assistant (free key from Google AI Studio) |
| `GEMINI_MODEL` | Gemini model name to use |
| `DATABASE_URL` | Optional PostgreSQL URL. Defaults to a local SQLite file |
| `CELERY_BROKER_URL` | Optional Redis URL for a Celery worker |

## How it is built

New backend features are files in `backend/app/routers/` (auto-mounted). New 3D layers go in `frontend/src/scene/layers/` and new panels in `frontend/src/features/<name>/`. They register themselves, so existing files never need editing.
