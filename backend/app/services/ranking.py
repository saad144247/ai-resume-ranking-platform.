import uuid

import math

def _cosine_distance(vec_a, vec_b) -> float:
    if not vec_a or not vec_b:
        return 1.0
    a = [float(x) for x in vec_a]
    b = [float(x) for x in vec_b]
    n = min(len(a), len(b))
    if n == 0:
        return 1.0
    a, b = a[:n], b[:n]
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 1.0
    sim = max(min(dot / (norm_a * norm_b), 1.0), -1.0)
    return max(min(1.0 - sim, 2.0), 0.0)


from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.recruitment import Candidate, CandidateEvaluation, JobDescription
from app.schemas.recruitment import RankedCandidateRead, RankingResponse, ScoreBreakdown
from app.services.rag_interviewer import generate_rag_assessment


def _compute_skill_match(
    required_skills: list[str], candidate_skills: list[str]
) -> tuple[float, list[str], list[str]]:
    if not required_skills:
        return 100.0, list(candidate_skills[:6]), []

    cand_lower = {s.lower(): s for s in candidate_skills}
    matched: list[str] = []
    missing: list[str] = []

    for req in required_skills:
        req_l = req.lower().strip()
        if not req_l:
            continue
        if req_l in cand_lower:
            matched.append(req)
        elif any(req_l in c_l or c_l in req_l for c_l in cand_lower):
            matched.append(req)
        else:
            missing.append(req)

    score = (len(matched) / max(len(required_skills), 1)) * 100.0
    return round(min(max(score, 0.0), 100.0), 2), matched, missing


def _compute_experience_score(candidate_years: float, min_required_years: float) -> float:
    if min_required_years <= 0.0:
        return 100.0 if candidate_years >= 0.0 else 50.0
    if candidate_years >= min_required_years:
        bonus = min((candidate_years - min_required_years) * 4.0, 10.0)
        return round(min(90.0 + bonus, 100.0), 2)
    ratio = max(candidate_years / min_required_years, 0.0)
    return round(min(ratio * 85.0, 85.0), 2)


async def rank_candidates_for_job(
    db: AsyncSession,
    job: JobDescription,
    refresh_rag: bool = False,
) -> RankingResponse:
    # pgvector cosine distance operator (<=>): similarity = 1 - distance
    candidates_list = (await db.execute(select(Candidate))).scalars().all()
    rows = [
        (c, _cosine_distance(c.embedding, job.embedding))
        for c in candidates_list
    ]
    rows.sort(key=lambda item: item[1])

    existing_evals_stmt = select(CandidateEvaluation).where(CandidateEvaluation.job_id == job.id)
    existing_evals = {
        ev.candidate_id: ev for ev in (await db.execute(existing_evals_stmt)).scalars().all()
    }

    scored_entries: list[tuple[float, Candidate, float, float, float, list[str], list[str]]] = []

    for candidate, distance in rows:
        dist_val = float(distance) if distance is not None else 1.0
        # Clamp cosine similarity to [0, 1] then scale to [0, 100]
        similarity_unit = min(max(1.0 - dist_val, 0.0), 1.0)
        semantic_score = round(similarity_unit * 100.0, 2)

        skill_score, matched_skills, missing_skills = _compute_skill_match(
            job.required_skills or [], candidate.extracted_skills or []
        )
        exp_score = _compute_experience_score(
            float(candidate.years_experience or 0.0), float(job.min_years_experience or 0.0)
        )

        # Weighted composite score: 35% vector similarity, 45% required skill match, 20% experience fit
        overall = round(
            (0.35 * semantic_score) + (0.45 * skill_score) + (0.20 * exp_score),
            2,
        )
        scored_entries.append(
            (overall, candidate, semantic_score, skill_score, exp_score, matched_skills, missing_skills)
        )

    scored_entries.sort(key=lambda item: item[0], reverse=True)

    ranked_items: list[RankedCandidateRead] = []
    for idx, (overall, candidate, semantic_score, skill_score, exp_score, matched_skills, missing_skills) in enumerate(
        scored_entries, start=1
    ):
        cached_eval = existing_evals.get(candidate.id)
        if cached_eval and not refresh_rag:
            rag_summary = cached_eval.rag_summary
            interview_questions = list(cached_eval.interview_questions or [])
            cached_eval.overall_score = overall
            cached_eval.semantic_similarity = semantic_score
            cached_eval.skill_match_score = skill_score
            cached_eval.experience_score = exp_score
            cached_eval.matched_skills = matched_skills
            cached_eval.missing_skills = missing_skills
        else:
            rag_summary, interview_questions = await generate_rag_assessment(
                job=job,
                candidate=candidate,
                overall_score=overall,
                matched_skills=matched_skills,
                missing_skills=missing_skills,
            )
            if cached_eval:
                cached_eval.overall_score = overall
                cached_eval.semantic_similarity = semantic_score
                cached_eval.skill_match_score = skill_score
                cached_eval.experience_score = exp_score
                cached_eval.matched_skills = matched_skills
                cached_eval.missing_skills = missing_skills
                cached_eval.rag_summary = rag_summary
                cached_eval.interview_questions = interview_questions
            else:
                new_eval = CandidateEvaluation(
                    id=uuid.uuid4(),
                    job_id=job.id,
                    candidate_id=candidate.id,
                    overall_score=overall,
                    semantic_similarity=semantic_score,
                    skill_match_score=skill_score,
                    experience_score=exp_score,
                    matched_skills=matched_skills,
                    missing_skills=missing_skills,
                    rag_summary=rag_summary,
                    interview_questions=interview_questions,
                )
                db.add(new_eval)

        ranked_items.append(
            RankedCandidateRead(
                rank=idx,
                candidate_id=candidate.id,
                full_name=candidate.full_name,
                email=candidate.email,
                filename=candidate.filename,
                years_experience=candidate.years_experience,
                extracted_skills=list(candidate.extracted_skills or []),
                scores=ScoreBreakdown(
                    overall_score=overall,
                    semantic_similarity=semantic_score,
                    skill_match_score=skill_score,
                    experience_score=exp_score,
                ),
                matched_skills=matched_skills,
                missing_skills=missing_skills,
                rag_summary=rag_summary,
                interview_questions=interview_questions,
            )
        )

    await db.flush()

    return RankingResponse(
        job=job,
        total_candidates=len(ranked_items),
        rankings=ranked_items,
    )