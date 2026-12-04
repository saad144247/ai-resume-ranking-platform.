# AI Resume Parsing & Candidate Ranking Platform

An end-to-end full-stack recruitment intelligence application that parses uploaded PDF and DOCX resumes, generates semantic vector embeddings, stores structured profiles and embedding arrays in PostgreSQL, and ranks candidates against job descriptions using cosine similarity scoring and Retrieval-Augmented Generation (RAG) interview synthesis.

---

## Features

- **Multi-File Resume Parsing**: Extracts text from `.pdf` (`pypdf`) and `.docx` (`python-docx`) files and infers candidate name, email, years of experience, skills, and summary.
- **Semantic Embeddings & Scoring**: Generates 1536-dimensional embeddings (using OpenAI `text-embedding-3-small` when `OPENAI_API_KEY` is configured, or a deterministic normalized token-hash fallback offline) and computes a weighted match score:
  - **Cosine Similarity (35%)**: Semantic similarity between job and candidate embeddings.
  - **Required Skill Coverage (45%)**: Match and gap analysis against job `required_skills`.
  - **Experience Alignment (20%)**: Alignment with `min_years_experience`.
- **RAG Candidate Fit & Interview Questions**: Generates a grounded fit summary and targeted technical interview questions, cached per job-candidate pair in `candidate_evaluations`.
- **Interactive Recruiter Dashboard**: Create and edit job descriptions, re-rank candidates, upload/delete resumes, and refresh RAG insights from a Next.js UI.

---

## Architecture & How It Works

1. **Multi-File Resume Ingestion (`POST /api/v1/resumes/upload`, `GET /api/v1/resumes/`, `DELETE /api/v1/resumes/{candidate_id}`)**
   - The Next.js frontend sends one or more `.pdf` / `.docx` files via `multipart/form-data` to FastAPI.
   - `app/services/parser.py` parses resume text and extracts structured fields.
   - `app/services/embeddings.py` creates vector embeddings and saves `Candidate` records via SQLAlchemy 2 async ORM.

2. **Interactive Job Description Management (`POST /api/v1/jobs/`, `GET /api/v1/jobs/`, `PUT /api/v1/jobs/{job_id}`)**
   - Recruiters define job title, department, required skills, minimum experience, and technical scope.
   - Validated via Pydantic v2 schemas and stored in `job_descriptions`.

3. **Ranking & RAG Evaluation (`GET /api/v1/rankings/{job_id}`)**
   - Computes cosine similarity alongside skill match and experience scores, ranks candidates, and generates/caches RAG summaries and interview questions via `app/services/rag_interviewer.py`.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend**: FastAPI, Uvicorn, Pydantic v2, Pydantic Settings, HTTPX, `pypdf`, `python-docx`
- **Database & Migrations**: PostgreSQL 17, SQLAlchemy 2 (Async ORM + `asyncpg`), Alembic

---

## Project Structure

```text
ai-resume-ranking-platform/
├── backend/
│   ├── alembic/          # Database migrations
│   ├── app/
│   │   ├── api/          # FastAPI routes (jobs, resumes, rankings)
│   │   ├── core/         # Config and database setup
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic request/response schemas
│   │   └── services/     # Resume parser, embeddings, ranking, RAG interviewer
│   └── requirements.txt
├── frontend/
│   └── app/              # Next.js App Router pages, components, types, API client
└── README.md
```

---

## Local Setup Instructions

### 1. Database Setup (PostgreSQL)
Create the database in PostgreSQL:

```bash
psql -U postgres -c "CREATE DATABASE talent_ranker;"
```

### 2. Backend Setup (FastAPI)
Open a terminal in the `backend` folder:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file in `backend/` with your database connection string (and optional `OPENAI_API_KEY`):

```env
DATABASE_URL=postgresql+asyncpg://postgres:YOUR_PASSWORD@127.0.0.1:5432/talent_ranker
OPENAI_API_KEY=
```

Run migrations and start the backend server:

```bash
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend Setup (Next.js)
Open a second terminal in the `frontend` folder:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser to use the application.