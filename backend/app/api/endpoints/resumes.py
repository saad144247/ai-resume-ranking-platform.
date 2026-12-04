import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db_session
from app.models.recruitment import Candidate
from app.schemas.recruitment import CandidateRead, CandidateUploadResponse
from app.services.embeddings import generate_embedding
from app.services.parser import parse_resume_document

router = APIRouter()


@router.post("/upload", response_model=CandidateUploadResponse, status_code=status.HTTP_201_CREATED)
async def upload_resumes(
    files: list[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db_session),
) -> CandidateUploadResponse:
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one PDF or DOCX resume file must be uploaded.",
        )

    created_candidates: list[Candidate] = []
    errors: list[dict[str, str]] = []

    for upload in files:
        filename = upload.filename or "unknown_resume"
        try:
            content = await upload.read()
            if not content:
                raise ValueError("Uploaded file is empty.")

            parsed = parse_resume_document(filename, content)
            embedding_source = (
                f"Candidate: {parsed['full_name']}\n"
                f"Skills: {', '.join(parsed['extracted_skills'])}\n"
                f"Experience: {parsed['years_experience']} years\n"
                f"Summary: {parsed['summary']}\n"
                f"Resume Text:\n{parsed['raw_text']}"
            )
            embedding = await generate_embedding(embedding_source)

            candidate = Candidate(
                id=uuid.uuid4(),
                full_name=str(parsed["full_name"]),
                email=parsed["email"],  # type: ignore[arg-type]
                filename=filename,
                file_type=str(parsed["file_type"]),
                raw_text=str(parsed["raw_text"]),
                extracted_skills=list(parsed["extracted_skills"]),  # type: ignore[arg-type]
                years_experience=float(parsed["years_experience"]),  # type: ignore[arg-type]
                summary=str(parsed["summary"]),
                embedding=embedding,
            )
            db.add(candidate)
            created_candidates.append(candidate)
        except Exception as exc:
            errors.append({"filename": filename, "error": str(exc)})

    await db.flush()

    return CandidateUploadResponse(
        uploaded_count=len(created_candidates),
        candidates=[CandidateRead.model_validate(c) for c in created_candidates],
        errors=errors,
    )


@router.get("/", response_model=list[CandidateRead])
async def list_candidates(
    db: AsyncSession = Depends(get_db_session),
) -> list[CandidateRead]:
    stmt = select(Candidate).order_by(Candidate.created_at.desc())
    candidates = (await db.execute(stmt)).scalars().all()
    return [CandidateRead.model_validate(c) for c in candidates]


@router.delete("/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_candidate(
    candidate_id: uuid.UUID,
    db: AsyncSession = Depends(get_db_session),
) -> None:
    candidate = await db.get(Candidate, candidate_id)
    if not candidate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Candidate not found.")
    await db.delete(candidate)