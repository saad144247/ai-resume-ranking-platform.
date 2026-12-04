from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CandidateRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: str | None = None
    filename: str
    file_type: str
    extracted_skills: list[str]
    years_experience: float
    summary: str
    created_at: datetime


class CandidateUploadResponse(BaseModel):
    uploaded_count: int
    candidates: list[CandidateRead]
    errors: list[dict[str, str]] = Field(default_factory=list)


class JobCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=255)
    department: str = Field(default="Engineering", min_length=2, max_length=120)
    description_text: str = Field(..., min_length=20)
    required_skills: list[str] = Field(default_factory=list)
    min_years_experience: float = Field(default=0.0, ge=0.0, le=40.0)

    @field_validator("required_skills")
    @classmethod
    def normalize_skills(cls, value: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for skill in value:
            s = skill.strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                cleaned.append(s)
        return cleaned


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=255)
    department: str | None = Field(default=None, min_length=2, max_length=120)
    description_text: str | None = Field(default=None, min_length=20)
    required_skills: list[str] | None = None
    min_years_experience: float | None = Field(default=None, ge=0.0, le=40.0)


class JobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    department: str
    description_text: str
    required_skills: list[str]
    min_years_experience: float
    created_at: datetime
    updated_at: datetime


class ScoreBreakdown(BaseModel):
    overall_score: float = Field(..., ge=0.0, le=100.0)
    semantic_similarity: float = Field(..., ge=0.0, le=100.0)
    skill_match_score: float = Field(..., ge=0.0, le=100.0)
    experience_score: float = Field(..., ge=0.0, le=100.0)


class InterviewQuestionItem(BaseModel):
    question: str
    target_area: str


class RankedCandidateRead(BaseModel):
    rank: int = Field(..., ge=1)
    candidate_id: UUID
    full_name: str
    email: str | None = None
    filename: str
    years_experience: float
    extracted_skills: list[str]
    scores: ScoreBreakdown
    matched_skills: list[str]
    missing_skills: list[str]
    rag_summary: str
    interview_questions: list[str]


class RankingResponse(BaseModel):
    job: JobRead
    total_candidates: int
    rankings: list[RankedCandidateRead]