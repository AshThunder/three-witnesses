import os
from dataclasses import dataclass

APP_NAME = "Three Witnesses"
APP_SLUG = "three-witnesses"


@dataclass(frozen=True)
class Settings:
    app_name: str
    app_slug: str
    sentry_dsn: str
    sentry_org_slug: str
    sentry_project_slug: str
    sentry_environment: str
    sentry_release: str
    gemini_api_key: str
    groq_api_key: str
    agent_model: str
    live_mode_enabled: bool
    max_live_runs_per_ip_hour: int
    max_live_runs_per_day: int
    max_agent_steps: int


def get_settings() -> Settings:
    return Settings(
        app_name=APP_NAME,
        app_slug=APP_SLUG,
        sentry_dsn=os.getenv("SENTRY_DSN", "").strip(),
        sentry_org_slug=os.getenv("SENTRY_ORG_SLUG", "").strip(),
        sentry_project_slug=os.getenv("SENTRY_PROJECT_SLUG", "").strip(),
        sentry_environment=os.getenv("SENTRY_ENVIRONMENT", "development").strip(),
        sentry_release=os.getenv("SENTRY_RELEASE", f"{APP_SLUG}@dev").strip(),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        groq_api_key=os.getenv("GROQ_API_KEY", "").strip(),
        agent_model=os.getenv("AGENT_MODEL", "").strip(),
        live_mode_enabled=os.getenv("LIVE_MODE_ENABLED", "true").lower() == "true",
        max_live_runs_per_ip_hour=int(os.getenv("MAX_LIVE_RUNS_PER_IP_HOUR", "5")),
        max_live_runs_per_day=int(os.getenv("MAX_LIVE_RUNS_PER_DAY", "30")),
        max_agent_steps=int(os.getenv("MAX_AGENT_STEPS", "8")),
    )
