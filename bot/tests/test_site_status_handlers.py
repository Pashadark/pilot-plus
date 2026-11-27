from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from bot.handlers.site_status import (
    cancel_restart,
    check_site,
    confirm_restart,
    request_restart,
    show_status,
)
from bot.services.site_status import SiteProbeResult, SiteStatusSnapshot


def callback(*, user_id=123, chat_id=-100777, data=""):
    message = SimpleNamespace(
        chat=SimpleNamespace(id=chat_id, type="supergroup"),
        answer=AsyncMock(),
        edit_text=AsyncMock(),
    )
    return SimpleNamespace(
        from_user=SimpleNamespace(id=user_id),
        message=message,
        data=data,
        answer=AsyncMock(),
    )


def service(*, healthy=True, admin=True):
    return SimpleNamespace(
        probe=AsyncMock(
            return_value=SiteProbeResult(
                healthy=healthy,
                checked_at=datetime(2027, 1, 15, 10, 30, tzinfo=UTC),
            )
        ),
        read_snapshot=lambda: SiteStatusSnapshot(
            state="UP" if healthy else "DOWN",
            failures=0 if healthy else 2,
            updated_at=datetime(2027, 1, 15, 10, 29, tzinfo=UTC),
        ),
        can_restart=lambda telegram_user_id: admin and telegram_user_id == 123,
        request_web_restart=AsyncMock(
            return_value=SimpleNamespace(id="request-1", requested_at="2027-01-15T10:30:00.000Z")
        ),
    )


@pytest.mark.asyncio
async def test_check_reports_live_result_in_staff_chat():
    event = callback()

    await check_site(event, service(), -100777)

    event.answer.assert_awaited_once_with(
        "Сайт работает · 13:30 МСК",
        show_alert=True,
    )


@pytest.mark.asyncio
async def test_controls_reject_another_chat_without_probing():
    event = callback(chat_id=-100999)
    status = service()

    await check_site(event, status, -100777)

    status.probe.assert_not_awaited()
    event.answer.assert_awaited_once_with("Кнопка недоступна", show_alert=True)


@pytest.mark.asyncio
async def test_status_combines_probe_and_watchdog_snapshot():
    event = callback()

    await show_status(event, service(healthy=False), -100777)

    text = event.answer.await_args.args[0]
    assert "Сайт: недоступен" in text
    assert "Watchdog: сбой" in text
    assert "13:30 МСК" in text


@pytest.mark.asyncio
async def test_restart_requires_configured_admin():
    event = callback()

    await request_restart(event, service(admin=False), -100777, now=lambda: 1_800_000_000)

    event.message.answer.assert_not_awaited()
    event.answer.assert_awaited_once_with("Недостаточно прав", show_alert=True)


@pytest.mark.asyncio
async def test_restart_shows_bound_confirmation():
    event = callback()

    await request_restart(event, service(), -100777, now=lambda: 1_800_000_000)

    markup = event.message.answer.await_args.kwargs["reply_markup"]
    callbacks = [button.callback_data for row in markup.inline_keyboard for button in row]
    assert callbacks == [
        "site_status:confirm:123:1800000000",
        "site_status:cancel:123:1800000000",
    ]


@pytest.mark.asyncio
async def test_confirmation_rejects_another_or_expired_user():
    wrong = callback(user_id=456, data="site_status:confirm:123:1800000000")
    expired = callback(data="site_status:confirm:123:1800000000")
    status = service()

    await confirm_restart(wrong, status, -100777, now=lambda: 1_800_000_010)
    await confirm_restart(expired, status, -100777, now=lambda: 1_800_000_061)

    status.request_web_restart.assert_not_awaited()
    wrong.answer.assert_awaited_once_with("Подтверждение принадлежит другому сотруднику", show_alert=True)
    expired.answer.assert_awaited_once_with("Подтверждение истекло", show_alert=True)


@pytest.mark.asyncio
async def test_valid_confirmation_creates_one_request_and_closes_prompt():
    event = callback(data="site_status:confirm:123:1800000000")
    status = service()

    await confirm_restart(event, status, -100777, now=lambda: 1_800_000_010)

    status.request_web_restart.assert_awaited_once_with(123)
    event.message.edit_text.assert_awaited_once_with("♻️ Перезапуск сайта запущен.")
    event.answer.assert_awaited_once_with("Перезапуск сайта запущен", show_alert=True)


@pytest.mark.asyncio
async def test_cancel_only_closes_the_original_users_prompt():
    event = callback(data="site_status:cancel:123:1800000000")

    await cancel_restart(event, -100777)

    event.message.edit_text.assert_awaited_once_with("Перезапуск отменён.")
    event.answer.assert_awaited_once()
