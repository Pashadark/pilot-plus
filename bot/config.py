from pathlib import Path

from pydantic import AnyHttpUrl, Field, RedisDsn, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    telegram_bot_token: SecretStr
    pilot_api_base_url: AnyHttpUrl
    pilot_bot_service_token: SecretStr
    redis_url: RedisDsn
    pilot_staff_chat_id: int
    request_timeout_seconds: float = Field(default=8.0, ge=1.0, le=30.0)
    site_status_url: AnyHttpUrl = "https://supapro.ru/login"
    supapro_control_dir: Path = Path("/run/supapro-control")
    site_status_state_path: Path = Path("/run/supapro-site-status.json")
    site_restart_admin_ids: str = ""

    @property
    def site_restart_admin_id_set(self) -> frozenset[int]:
        values = [value.strip() for value in self.site_restart_admin_ids.split(",")]
        if any(value and (not value.isdigit() or int(value) <= 0) for value in values):
            raise ValueError("SITE_RESTART_ADMIN_IDS must contain positive Telegram user IDs")
        return frozenset(int(value) for value in values if value)
