import asyncio
from dataclasses import dataclass
from datetime import UTC, datetime
import json
import os
from pathlib import Path
from typing import Callable
from uuid import uuid4

import httpx


class SiteStatusPermissionError(PermissionError):
    pass


@dataclass(frozen=True)
class SiteProbeResult:
    healthy: bool
    checked_at: datetime


@dataclass(frozen=True)
class SiteStatusSnapshot:
    state: str
    failures: int
    updated_at: datetime | None


@dataclass(frozen=True)
class RestartRequest:
    id: str
    requested_at: str


class SiteStatusService:
    def __init__(
        self,
        *,
        url: str,
        control_dir: Path,
        state_path: Path,
        restart_admin_ids: frozenset[int],
        http: httpx.AsyncClient | None = None,
        now: Callable[[], datetime] | None = None,
    ) -> None:
        self.url = url
        self.control_dir = control_dir
        self.state_path = state_path
        self.restart_admin_ids = restart_admin_ids
        self._http = http or httpx.AsyncClient(
            timeout=httpx.Timeout(6.0),
            follow_redirects=False,
        )
        self._now = now or (lambda: datetime.now(UTC))

    async def probe(self) -> SiteProbeResult:
        checked_at = self._now()
        try:
            response = await self._http.get(
                self.url,
                headers={"User-Agent": "SupaPro-Telegram-Site-Control/1.0"},
            )
            healthy = response.status_code == 200 and b"data-dpl-id=" in response.content
        except httpx.HTTPError:
            healthy = False
        return SiteProbeResult(healthy=healthy, checked_at=checked_at)

    def read_snapshot(self) -> SiteStatusSnapshot | None:
        try:
            value = json.loads(self.state_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        if not isinstance(value, dict):
            return None
        state = value.get("state")
        failures = value.get("failures")
        updated_at_raw = value.get("updatedAt")
        if state not in {"UP", "UPDATING", "DOWN"} or not isinstance(failures, int):
            return None
        updated_at = (
            datetime.fromtimestamp(updated_at_raw, tz=UTC)
            if isinstance(updated_at_raw, (int, float))
            else None
        )
        return SiteStatusSnapshot(
            state=state,
            failures=max(0, failures),
            updated_at=updated_at,
        )

    async def request_web_restart(self, telegram_user_id: int) -> RestartRequest:
        if not self.can_restart(telegram_user_id):
            raise SiteStatusPermissionError("SITE_RESTART_FORBIDDEN")
        request_id = str(uuid4())
        requested_at = (
            self._now().astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        )
        payload = {
            "requestId": request_id,
            "requestedAt": requested_at,
            "actorTelegramUserId": str(telegram_user_id),
            "origin": "telegram",
            "scope": "web",
        }
        await asyncio.to_thread(self._write_request, request_id, payload)
        return RestartRequest(id=request_id, requested_at=requested_at)

    def can_restart(self, telegram_user_id: int) -> bool:
        return telegram_user_id in self.restart_admin_ids

    def _write_request(self, request_id: str, payload: dict[str, str]) -> None:
        staging = self.control_dir / "staging" / f"{request_id}.request.json.tmp"
        destination = self.control_dir / "requests" / f"{request_id}.request.json"
        descriptor = os.open(staging, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
                json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))
                handle.write("\n")
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(staging, destination)
        except BaseException:
            staging.unlink(missing_ok=True)
            raise

    async def close(self) -> None:
        await self._http.aclose()
