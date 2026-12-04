from pydantic_settings import BaseSettings, SettingsConfigDict
 
class Settings(BaseSettings):
    APP_NAME: str = "AI Resume Parsing ^& Candidate Ranking Platform"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"
    CORS_ORIGINS: str = "http://localhost:3000"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/talent_ranker"
    OPENAI_API_KEY: str = ""
    EMBEDDING_MODEL: str = "text-embedding-3-small"
    CHAT_MODEL: str = "gpt-4o-mini"
    EMBEDDING_DIMENSION: int = 1536
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore") 
    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
 
settings = Settings()
