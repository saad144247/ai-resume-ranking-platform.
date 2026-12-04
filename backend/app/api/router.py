from fastapi import APIRouter

from app.api.endpoints import jobs, rankings, resumes

api_router = APIRouter()
api_router.include_router(resumes.router, prefix="/resumes", tags=["Resumes"])
api_router.include_router(jobs.router, prefix="/jobs", tags=["Jobs"])
api_router.include_router(rankings.router, prefix="/rankings", tags=["Rankings"])