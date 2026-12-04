import json
import re

import httpx

from app.core.config import settings
from app.models.recruitment import Candidate, JobDescription


def _fallback_rag_assessment(
    job: JobDescription,
    candidate: Candidate,
    overall_score: float,
    matched_skills: list[str],
    missing_skills: list[str],
) -> tuple[str, list[str]]:
    matched_str = ", ".join(matched_skills) if matched_skills else "core engineering fundamentals"
    missing_str = ", ".join(missing_skills) if missing_skills else "none identified in resume"

    summary = (
        f"Retrieved context for {candidate.full_name} ({candidate.years_experience:g} yrs exp) against "
        f"'{job.title}' shows a {overall_score:.1f}% composite fit. Verified strengths align with "
        f"{matched_str}; primary skill gaps to probe: {missing_str}."
    )

    questions: list[str] = []
    for skill in missing_skills[:2]:
        questions.append(
            f"For the '{job.title}' role, how would you ramp up on {skill} and apply it to production systems given your background in {matched_str}?"
        )
    for skill in matched_skills[:2]:
        questions.append(
            f"Walk through a real project where you used {skill} at scale—what trade-offs or failure modes did you resolve?"
        )
    questions.append(
        f"Given the minimum requirement of {job.min_years_experience:g} years of experience for '{job.title}', describe your most complex end-to-end delivery from design to deployment."
    )

    return summary, questions[:4]


async def generate_rag_assessment(
    job: JobDescription,
    candidate: Candidate,
    overall_score: float,
    matched_skills: list[str],
    missing_skills: list[str],
) -> tuple[str, list[str]]:
    if not settings.OPENAI_API_KEY:
        return _fallback_rag_assessment(
            job, candidate, overall_score, matched_skills, missing_skills
        )

    retrieved_context = (
        f"JOB TITLE: {job.title}\n"
        f"DEPARTMENT: {job.department}\n"
        f"REQUIRED SKILLS: {', '.join(job.required_skills)}\n"
        f"MIN YEARS EXPERIENCE: {job.min_years_experience}\n"
        f"JOB DESCRIPTION:\n{job.description_text[:2500]}\n\n"
        f"CANDIDATE NAME: {candidate.full_name}\n"
        f"CANDIDATE EXPERIENCE (YRS): {candidate.years_experience}\n"
        f"CANDIDATE SKILLS: {', '.join(candidate.extracted_skills)}\n"
        f"MATCHED SKILLS: {', '.join(matched_skills)}\n"
        f"MISSING SKILLS: {', '.join(missing_skills)}\n"
        f"COMPOSITE SCORE: {overall_score:.1f}%\n"
        f"RESUME EXCERPT:\n{candidate.raw_text[:3000]}"
    )

    prompt = (
        "You are a technical recruiting evaluator. Using ONLY the retrieved context below, "
        "return a strict JSON object with two keys:\n"
        '1. "rag_summary": a concise 2-3 sentence grounded evaluation of candidate fit and skill gaps.\n'
        '2. "interview_questions": a list of 4 targeted technical interview questions addressing '
        "missing skills and past project claims.\n\n"
        f"{retrieved_context}"
    )

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.CHAT_MODEL,
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": "Respond only with valid JSON."},
                        {"role": "user", "content": prompt},
                    ],
                },
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"].strip()
            json_match = re.search(r"\{.*\}", content, re.DOTALL)
            parsed = json.loads(json_match.group(0) if json_match else content)
            summary = str(parsed.get("rag_summary", "")).strip()
            questions = [str(q).strip() for q in parsed.get("interview_questions", []) if str(q).strip()]
            if summary and questions:
                return summary, questions[:5]
    except Exception:
        pass

    return _fallback_rag_assessment(
        job, candidate, overall_score, matched_skills, missing_skills
    )