from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    app_env: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./course_finder.db"
    bot_token: str = ""
    youtube_api_key: str = ""
    admin_ids: str = ""
    required_channel: str = ""
    required_channel_url: str = ""
    webhook_secret: str = ""
    dashboard_username: str = ""
    dashboard_password: str = ""

    @property
    def admins(self) -> set[int]:
        return {int(value.strip()) for value in self.admin_ids.split(",") if value.strip().isdigit()}


@lru_cache
def get_settings() -> Settings:
    return Settings()
