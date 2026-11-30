# 🏙️ Code City

**Every codebase has a city. Explore yours.**

Code City is an interactive 3D codebase visualizer that transforms GitHub repositories into explorable cyber cities. Instead of navigating through hundreds of files and folders, developers can explore their project visually, understand its architecture, and discover how different parts of the codebase are connected.

Each file is represented as a building, folders form districts, and dependencies appear as connected roads. The goal is to make understanding unfamiliar codebases more intuitive, visual, and engaging.

## 🚀 Project Preview

![Code City Preview](C:\Users\HP\Desktop\code-city\docs\screenshots/homepage.png)

## ✨ Key Features

- **3D Codebase Visualization:** Converts repository files and folders into an interactive 3D city.
- **Dependency Visualization:** Displays relationships between files through connected roads and animated data streams.
- **Code Health Analysis:** Identifies complexity, duplicated code, tight coupling, missing tests, and unused files.
- **Git History Visualization:** Explore previous commits and see how the codebase evolves over time.
- **AI-Powered Assistant:** Ask questions about your repository using Google Gemini, with relevant buildings highlighted.
- **Architecture Mapping:** Explore modules, application layers, circular dependencies, and architectural bottlenecks.
- **Repository Comparison:** Compare two repositories or branches visually.
- **Analytics Dashboard:** Explore codebase insights through a searchable file explorer and analytics panels.
- **Interactive Exploration:** Switch between orbit and walk modes to explore the 3D environment.
- **Saved Projects:** Save analyzed repositories using SQLite or PostgreSQL, with optional Celery background processing.

## 🛠️ Tech Stack

**Frontend:** React, Vite, Tailwind CSS, Three.js, React Three Fiber

**Backend:** Python, FastAPI, SQLAlchemy, Python AST

**APIs & AI:** GitHub REST API, Google Gemini API

**Database & Background Tasks:** SQLite, PostgreSQL, Celery, Redis (optional)

## 📸 Screenshots

Here are some screenshots showcasing different parts of Code City.

(C:\Users\HP\Desktop\code-city\docs\screenshots\S2.png)
(C:\Users\HP\Desktop\code-city\docs\screenshots\S3.png)
(C:\Users\HP\Desktop\code-city\docs\screenshots\S4.png)
### 3D City View
![3D City View] (C:\Users\HP\Desktop\code-city\docs\screenshots\city-view.png)

### Analytics Dashboard
![Analytics Dashboard]  (C:\Users\HP\Desktop\code-city\docs\screenshots\Analytics Dashboard.png)

### Architecture Visualization
![Architecture View](docs/screenshots/architecture.png)

### File Explorer
![File Explorer](docs/screenshots/file-explorer.png)

## 🎬 Project Demo

Watch the video demonstration to see how Code City analyzes a GitHub repository and transforms it into an interactive 3D environment.

[▶ Watch Code City Demo on YouTube](YOUR_YOUTUBE_VIDEO_LINK)

## ⚙️ Getting Started

Follow these steps to run Code City locally.

### Prerequisites

- Python 3.10 or later
- Node.js 18 or later
- Git

### 1. Clone the repository

```bash
git clone https://github.com/realkaifmd/Code-city-.git
cd Code-city-
```

### 2. Set up the backend

```bash
cd backend

python -m venv .venv
```

Activate the virtual environment on Windows:

```powershell
.venv\Scripts\activate
```

Install dependencies:

```bash
python -m pip install -r requirements.txt -r requirements-extra.txt
```

Create your environment file:

```powershell
copy .env.example .env
```

Start the backend server:

```bash
python -m uvicorn app.main:app --reload --port 8000
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend

npm install
npm run dev
```

Open the application in your browser:

**http://localhost:5173**

Enter a GitHub repository, such as `pallets/flask`, to explore its codebase.

## 🔑 Environment Configuration

Configure the following variables in `backend/.env` as needed:

| Variable | Description |
|---|---|
| `GITHUB_TOKEN` | Optional GitHub token for higher API rate limits and private repository access |
| `GEMINI_API_KEY` | Enables the AI assistant |
| `GEMINI_MODEL` | Gemini model to use |
| `DATABASE_URL` | Optional PostgreSQL connection; SQLite is the default |
| `CELERY_BROKER_URL` | Optional Redis connection for background tasks |

**Note:** Never upload your `.env` file or API keys to GitHub.

## 📁 Project Structure

```text
Code-city/
│
├── backend/
│   └── app/
│       ├── routers/
│       ├── services/
│       ├── main.py
│       ├── config.py
│       └── celery_app.py
│
├── frontend/
│   └── src/
│       ├── scene/
│       └── features/
│
├── docs/
│   ├── screenshots/
│   └── demo.gif
│
└── README.md
```

## 🏗️ Architecture & Extensibility

Code City is designed with a modular structure to make future improvements easier.

- Backend features can be added through `backend/app/routers/`.
- New 3D visualization layers can be added under `frontend/src/scene/layers/`.
- New interface panels can be developed inside `frontend/src/features/`.

This structure helps keep different parts of the application organised and maintainable.

## 🎯 Project Goal

The idea behind Code City is simple: understanding a large codebase shouldn't feel like navigating through an endless collection of files.

By combining 3D visualization, code analysis, dependency mapping, and AI assistance, Code City provides a more interactive way to explore and understand software projects.

---

**Developed with curiosity, creativity, and a passion for building better developer tools.**