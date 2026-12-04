import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db_session
from app.models.recruitment import JobDescription
from app.schemas.recruitment import JobCreate, JobRead, JobUpdate
from app.services.embeddings import generate_embedding

router = APIRouter()


def _build_job_embedding_text(
    title: str,
    department: str,
    description_text: str,
    required_skills: list[str],
    min_years_experience: float,
) -> str:
    return (
        f"Job Title: {title}\n"
        f"Department: {department}\n"
        f"Required Skills: {', '.join(required_skills)}\n"
        f"Minimum Experience: {min_years_experience} years\n"
        f"Description:\n{description_text}"
    )


@router.post("/", response_model=JobRead, status_code=status.HTTP_201_CREATED)
async def create_job(
    payload: JobCreate,
    db: AsyncSession = Depends(get_db_session),
) -> JobRead:
    emb_text = _build_job_embedding_text(
        payload.title,
        payload.department,
        payload.description_text,
        payload.required_skills,
        payload.min_years_experience,
    )
    embedding = await generate_embedding(emb_text)

    job = JobDescription(
        id=uuid.uuid4(),
        title=payload.title.strip(),
        department=payload.department.strip(),
        description_text=payload.description_text.strip(),
        required_skills=payload.required_skills,
        min_years_experience=payload.min_years_experience,
        embedding=embedding,
    )
    db.add(job)
    await db.flush()
    return JobRead.model_validate(job)


@router.get("/", response_model=list[JobRead])
async def list_jobs(
    db: AsyncSession = Depends(get_db_session),
) -> list[JobRead]:
    stmt = select(JobDescription).order_by(JobDescription.created_at.desc())
    jobs = (await db.execute(stmt)).scalars().all()
    return [JobRead.model_validate(j) for j in jobs]


@router.put("/{job_id}", response_model=JobRead)
async def update_job(
    job_id: uuid.UUID,
    payload: JobUpdate,
    db: AsyncSession = Depends(get_db_session),
) -> JobRead:
    job = await db.get(JobDescription, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")

    if payload.title is not None:
        job.title = payload.title.strip()
    if payload.department is not None:
        job.department = payload.department.strip()
    if payload.description_text is not None:
        job.description_text = payload.description_text.strip()
    if payload.required_skills is not None:
        cleaned = []
        seen = set()
        for skill in payload.required_skills:
            s = skill.strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                cleaned.append(s)
        job.required_skills = cleaned
    if payload.min_years_experience is not None:
        job.min_years_experience = payload.min_years_experience

    emb_text = _build_job_embedding_text(
        job.title,
        job.department,
        job.description_text,
        list(job.required_skills or []),
        float(job.min_years_experience or 0.0),
    )
    job.embedding = await generate_embedding(emb_text)

    await db.flush()
    return JobRead.model_validate(job)