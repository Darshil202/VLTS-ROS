"""All configuration comes from environment variables (set in .env / .env.local, see the repo root)."""
import os
from dataclasses import dataclass, field


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


def _list(name: str, default: str) -> list[str]:
    return [x.strip() for x in os.getenv(name, default).split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    environment: str = field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", "sqlite:///./vlts.db"))

    # --- authentication ---
    jwt_secret_key: str = field(default_factory=lambda: os.getenv("JWT_SECRET_KEY", ""))
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = field(default_factory=lambda: int(os.getenv("ACCESS_TOKEN_MINUTES", "15")))
    refresh_token_days: int = field(default_factory=lambda: int(os.getenv("REFRESH_TOKEN_DAYS", "7")))
    login_max_failures: int = field(default_factory=lambda: int(os.getenv("LOGIN_MAX_FAILURES", "5")))
    login_lock_minutes: int = field(default_factory=lambda: int(os.getenv("LOGIN_LOCK_MINUTES", "15")))

    # --- web ---
    cors_origins: list[str] = field(default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:4200,http://localhost:8080"))
    enable_legacy_endpoints: bool = field(default_factory=lambda: _bool("ENABLE_LEGACY_ENDPOINTS", True))

    # --- routing / LLM (unchanged from the original project) ---
    osrm_url: str = field(default_factory=lambda: os.getenv("OSRM_URL", "http://osrm:5000"))
    ollama_url: str = field(default_factory=lambda: os.getenv("OLLAMA_URL", "http://ollama:11434"))
    ollama_model: str = field(default_factory=lambda: os.getenv("OLLAMA_MODEL", "llama3.2:3b"))

    def validate(self) -> None:
        """Fail fast at start-up instead of running with an unsafe configuration."""
        if len(self.jwt_secret_key) < 32:
            raise RuntimeError(
                "JWT_SECRET_KEY is missing or shorter than 32 characters. "
                "Run `npm run setup` (or: openssl rand -hex 32) and put it in .env.local"
            )


settings = Settings()
