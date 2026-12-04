import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db_session
from app.models.recruitment import JobDescription
from app.schemas.recruitment import RankingResponse
from app.services.ranking import rank_candidates_for_job

router = APIRouter()


@router.get("/{job_id}", response_model=RankingResponse)
async def get_job_rankings(
    job_id: uuid.UUID,
    refresh_rag: bool = Query(default=False, description="Force regenerate RAG summaries and questions"),
    db: AsyncSession = Depends(get_db_session),
) -> RankingResponse:
    job = await db.get(JobDescription, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")

    return await rank_candidates_for_job(db=db, job=job, refresh_rag=refresh_rag)