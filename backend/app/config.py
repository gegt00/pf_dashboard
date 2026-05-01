from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://pf_user:devpassword@localhost:5432/pf_db"
    ALLOWED_ORIGINS: str = "http://localhost:4200"
    MAX_UPLOAD_SIZE_MB: int = 50

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",")]

    class Config:
        env_file = ".env"


settings = Settings()
