import io
import re

from docx import Document
from pypdf import PdfReader

SKILL_CATALOG: tuple[str, ...] = (
    "Python",
    "TypeScript",
    "JavaScript",
    "Next.js",
    "React",
    "FastAPI",
    "Django",
    "Node.js",
    "PostgreSQL",
    "pgvector",
    "SQLAlchemy",
    "Alembic",
    "Pydantic",
    "Redis",
    "Docker",
    "Kubernetes",
    "AWS",
    "GCP",
    "Azure",
    "Git",
    "PyTorch",
    "TensorFlow",
    "LangChain",
    "RAG",
    "Vector Databases",
    "SQL",
    "REST API",
    "GraphQL",
    "Tailwind CSS",
    "HTML",
    "CSS",
    "Java",
    "C++",
    "Go",
)

EMAIL_REGEX = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
EXP_REGEX = re.compile(r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)", re.IGNORECASE)


def extract_text_from_bytes(filename: str, content: bytes) -> tuple[str, str]:
    lower_name = filename.lower()
    if lower_name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        pages_text: list[str] = []
        for page in reader.pages:
            extracted = page.extract_text() or ""
            if extracted.strip():
                pages_text.append(extracted.strip())
        text = "\n\n".join(pages_text).strip()
        if not text:
            raise ValueError("Could not extract readable text from PDF resume.")
        return text, "pdf"

    if lower_name.endswith(".docx"):
        doc = Document(io.BytesIO(content))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_vals = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_vals:
                    paragraphs.append(" | ".join(row_vals))
        text = "\n".join(paragraphs).strip()
        if not text:
            raise ValueError("Could not extract readable text from DOCX resume.")
        return text, "docx"

    raise ValueError("Unsupported file format. Only .pdf and .docx resumes are accepted.")


def infer_candidate_name(text: str, filename: str) -> str:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for line in lines[:5]:
        cleaned = re.sub(r"[^A-Za-z .'-]", "", line).strip()
        words = [w for w in cleaned.split() if w]
        lower_words = {w.lower() for w in words}
        excluded = {"resume", "curriculum", "vitae", "cv", "profile", "summary", "experience", "education"}
        if 2 <= len(words) <= 4 and not (lower_words & excluded) and "@" not in line:
            return " ".join(w.capitalize() for w in words)

    stem = filename.rsplit(".", 1)[0]
    stem_tokens = [tok for tok in re.split(r"[_\-\s]+", stem) if tok and tok.isalpha()]
    if stem_tokens:
        return " ".join(tok.capitalize() for tok in stem_tokens[:4])
    return "Unnamed Candidate"


def extract_email(text: str) -> str | None:
    match = EMAIL_REGEX.search(text)
    return match.group(0).lower() if match else None


def extract_skills(text: str) -> list[str]:
    found: list[str] = []
    for skill in SKILL_CATALOG:
        escaped = re.escape(skill)
        pattern = rf"(?<![A-Za-z0-9_+#.]){escaped}(?![A-Za-z0-9_+#.])"
        if re.search(pattern, text, re.IGNORECASE):
            found.append(skill)
    return found


def extract_years_experience(text: str) -> float:
    matches = EXP_REGEX.findall(text)
    numeric_values: list[float] = []
    for val in matches:
        try:
            num = float(val)
            if 0.0 <= num <= 45.0:
                numeric_values.append(num)
        except ValueError:
            continue
    if numeric_values:
        return round(max(numeric_values), 1)

    year_ranges = re.findall(r"\b(20\d{2})\s*(?:-|–|to)\s*(20\d{2}|present|current)\b", text, re.IGNORECASE)
    span_years = 0.0
    for start_s, end_s in year_ranges:
        start_y = int(start_s)
        end_y = 2026 if end_s.lower() in {"present", "current"} else int(end_s)
        if end_y >= start_y and (end_y - start_y) <= 30:
            span_years = max(span_years, float(end_y - start_y))
    return round(span_years, 1)


def build_resume_summary(full_name: str, skills: list[str], years_exp: float, raw_text: str) -> str:
    sentences = [
        s.strip()
        for s in re.split(r"(?<=[.!?])\s+|\n+", raw_text)
        if len(s.strip()) > 35 and "@" not in s
    ]
    lead = sentences[0][:220] if sentences else f"{full_name} brings technical background across software and data workflows."
    skill_str = ", ".join(skills[:8]) if skills else "general software engineering fundamentals"
    return f"{lead} | Key skills: {skill_str} | Estimated experience: {years_exp:g} yrs."


def parse_resume_document(filename: str, content: bytes) -> dict[str, object]:
    raw_text, file_type = extract_text_from_bytes(filename, content)
    full_name = infer_candidate_name(raw_text, filename)
    email = extract_email(raw_text)
    skills = extract_skills(raw_text)
    years_exp = extract_years_experience(raw_text)
    summary = build_resume_summary(full_name, skills, years_exp, raw_text)
    return {
        "full_name": full_name,
        "email": email,
        "filename": filename,
        "file_type": file_type,
        "raw_text": raw_text,
        "extracted_skills": skills,
        "years_experience": years_exp,
        "summary": summary,
    }