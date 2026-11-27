import json
from datetime import UTC, datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import UUID

import httpx
import pytest

from bot.services.site_status import SiteStatusService, SiteStatusPermissionError


def service(
    tmp_path: Path,
    http,
    *,
    admin_ids: frozenset[int] = frozenset({123}),
) -> SiteStatusService:
    (tmp_path / "requests").mkdir()
    (tmp_path / "staging").mkdir()
    state_path = tmp_path / "site-status.json"
    state_path.write_text(
        json.dumps({"state": "DOWN", "failures": 2, "updatedAt": 1_800_000_000}),
        encoding="utf-8",
    )
    return SiteStatusService(
        url="https://supapro.ru/login",
        control_dir=tmp_path,
        state_path=state_path,
        restart_admin_ids=admin_ids,
        http=http,
        now=lambda: datetime(2027, 1, 15, 10, 30, tzinfo=UTC),
    )


@pytest.mark.asyncio
async def test_probe_requires_success_and_the_deployment_marker(tmp_path):
    healthy = service(
        tmp_path,
        SimpleNamespace(
            get=AsyncMock(
                return_value=SimpleNamespace(
                    status_code=200,
                    content=b'<main data-dpl-id="release-1">ok</main>',
                )
            ),
            aclose=AsyncMock(),
        ),
    )

    result = await healthy.probe()

    assert result.healthy is True
    assert result.checked_at == datetime(2027, 1, 15, 10, 30, tzinfo=UTC)
    await healthy.close()


@pytest.mark.asyncio
async def test_probe_returns_unhealthy_on_timeout(tmp_path):
    site = service(
        tmp_path,
        SimpleNamespace(
            get=AsyncMock(side_effect=httpx.ReadTimeout("timeout")),
            aclose=AsyncMock(),
        ),
    )

    result = await site.probe()

    assert result.healthy is False
    await site.close()


def test_snapshot_rejects_unknown_or_malformed_state(tmp_path):
    site = service(
        tmp_path,
        SimpleNamespace(get=AsyncMock(), aclose=AsyncMock()),
    )
    site.state_path.write_text('{"state":"BROKEN","failures":"many"}', encoding="utf-8")

    assert site.read_snapshot() is None


@pytest.mark.asyncio
async def test_restart_rejects_non_admin_without_writing(tmp_path):
    site = service(
        tmp_path,
        SimpleNamespace(get=AsyncMock(), aclose=AsyncMock()),
    )

    with pytest.raises(SiteStatusPermissionError):
        await site.request_web_restart(456)

    assert list((tmp_path / "requests").iterdir()) == []
    await site.close()


def test_restart_admin_check_uses_the_explicit_allowlist(tmp_path):
    site = service(
        tmp_path,
        SimpleNamespace(get=AsyncMock(), aclose=AsyncMock()),
    )

    assert site.can_restart(123) is True
    assert site.can_restart(456) is False


@pytest.mark.asyncio
async def test_restart_writes_an_atomic_web_only_request(tmp_path):
    site = service(
        tmp_path,
        SimpleNamespace(get=AsyncMock(), aclose=AsyncMock()),
    )

    request = await site.request_web_restart(123)

    UUID(request.id)
    request_path = tmp_path / "requests" / f"{request.id}.request.json"
    payload = json.loads(request_path.read_text(encoding="utf-8"))
    assert payload == {
        "requestId": request.id,
        "requestedAt": "2027-01-15T10:30:00.000Z",
        "actorTelegramUserId": "123",
        "origin": "telegram",
        "scope": "web",
    }
    assert request.requested_at == payload["requestedAt"]
    assert request_path.stat().st_mode & 0o777 == 0o600
    assert list((tmp_path / "staging").iterdir()) == []
    await site.close()
