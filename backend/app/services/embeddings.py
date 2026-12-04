import hashlib
import math
import re

import httpx

from app.core.config import settings


def _deterministic_embedding(text: str, dimension: int) -> list[float]:
    normalized = re.sub(r"\s+", " ", text.lower()).strip()
    if not normalized:
        return [0.0] * dimension

    vec = [0.0] * dimension
    tokens = re.findall(r"[a-z0-9_+#.-]{2,}", normalized)

    # Unigram + bigram hashing for semantic-like token distribution
    features: list[str] = list(tokens)
    for i in range(len(tokens) - 1):
        features.append(f"{tokens[i]}_{tokens[i + 1]}")

    for feat in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "big") % dimension
        sign = 1.0 if (digest[4] % 2 == 0) else -1.0
        weight = 0.5 + (digest[5] / 255.0)
        vec[idx] += sign * weight

    norm = math.sqrt(sum(x * x for x in vec))
    if norm == 0.0:
        vec[0] = 1.0
        return vec
    return [round(x / norm, 8) for x in vec]


async def generate_embedding(text: str) -> list[float]:
    dim = settings.EMBEDDING_DIMENSION
    if not settings.OPENAI_API_KEY:
        return _deterministic_embedding(text, dim)

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                "https://api.openai.com/v1/embeddings",
                headers={
                    "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.EMBEDDING_MODEL,
                    "input": text[:8000],
                },
            )
            response.raise_for_status()
            payload = response.json()
            emb = payload["data"][0]["embedding"]
            if len(emb) == dim:
                return [float(x) for x in emb]
    except Exception:
        pass

    return _deterministic_embedding(text, dim)