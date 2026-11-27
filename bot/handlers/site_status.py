from collections.abc import Callable
from time import time
from zoneinfo import ZoneInfo

from aiogram import F, Router
from aiogram.types import CallbackQuery

from bot.keyboards.site_status import restart_confirmation
from bot.services.site_status import SiteStatusPermissionError, SiteStatusService


router = Router(name="site_status")
MOSCOW = ZoneInfo("Europe/Moscow")


def _in_staff_chat(callback: CallbackQuery, staff_chat_id: int) -> bool:
    return bool(callback.message and callback.message.chat.id == staff_chat_id)


async def _require_staff_chat(callback: CallbackQuery, staff_chat_id: int) -> bool:
    if _in_staff_chat(callback, staff_chat_id):
        return True
    await callback.answer("Кнопка недоступна", show_alert=True)
    return False


def _moscow_time(value) -> str:
    return value.astimezone(MOSCOW).strftime("%H:%M МСК")


def _confirmation(callback: CallbackQuery, action: str) -> tuple[int, int] | None:
    parts = str(callback.data or "").split(":")
    if len(parts) != 4 or parts[:2] != ["site_status", action]:
        return None
    try:
        telegram_user_id = int(parts[2])
        issued_at = int(parts[3])
    except ValueError:
        return None
    if telegram_user_id <= 0 or issued_at <= 0:
        return None
    return telegram_user_id, issued_at


@router.callback_query(F.data == "site_status:check")
async def check_site(
    callback: CallbackQuery,
    site_status_service: SiteStatusService,
    site_status_chat_id: int,
) -> None:
    if not await _require_staff_chat(callback, site_status_chat_id):
        return
    result = await site_status_service.probe()
    status = "Сайт работает" if result.healthy else "Сайт пока недоступен"
    await callback.answer(f"{status} · {_moscow_time(result.checked_at)}", show_alert=True)


@router.callback_query(F.data == "site_status:status")
async def show_status(
    callback: CallbackQuery,
    site_status_service: SiteStatusService,
    site_status_chat_id: int,
) -> None:
    if not await _require_staff_chat(callback, site_status_chat_id):
        return
    result = await site_status_service.probe()
    snapshot = site_status_service.read_snapshot()
    watchdog = {
        "UP": "работает",
        "UPDATING": "обновление",
        "DOWN": "сбой",
    }.get(snapshot.state if snapshot else "", "нет данных")
    site = "работает" if result.healthy else "недоступен"
    await callback.answer(
        f"Сайт: {site}\nWatchdog: {watchdog}\nПроверено: {_moscow_time(result.checked_at)}",
        show_alert=True,
    )


@router.callback_query(F.data == "site_status:restart")
async def request_restart(
    callback: CallbackQuery,
    site_status_service: SiteStatusService,
    site_status_chat_id: int,
    now: Callable[[], float] = time,
) -> None:
    if not await _require_staff_chat(callback, site_status_chat_id):
        return
    if not site_status_service.can_restart(callback.from_user.id):
        await callback.answer("Недостаточно прав", show_alert=True)
        return
    if not callback.message:
        await callback.answer("Сообщение недоступно", show_alert=True)
        return
    issued_at = int(now())
    await callback.message.answer(
        "♻️ Перезапустить только веб-сервис СУПА ПРО?",
        reply_markup=restart_confirmation(callback.from_user.id, issued_at),
    )
    await callback.answer()


@router.callback_query(F.data.startswith("site_status:confirm:"))
async def confirm_restart(
    callback: CallbackQuery,
    site_status_service: SiteStatusService,
    site_status_chat_id: int,
    now: Callable[[], float] = time,
) -> None:
    if not await _require_staff_chat(callback, site_status_chat_id):
        return
    confirmation = _confirmation(callback, "confirm")
    if not confirmation:
        await callback.answer("Кнопка устарела", show_alert=True)
        return
    telegram_user_id, issued_at = confirmation
    if callback.from_user.id != telegram_user_id:
        await callback.answer(
            "Подтверждение принадлежит другому сотруднику",
            show_alert=True,
        )
        return
    if int(now()) - issued_at > 60:
        await callback.answer("Подтверждение истекло", show_alert=True)
        return
    try:
        await site_status_service.request_web_restart(telegram_user_id)
    except SiteStatusPermissionError:
        await callback.answer("Недостаточно прав", show_alert=True)
        return
    except OSError:
        await callback.answer("Не удалось запустить перезапуск", show_alert=True)
        return
    if callback.message:
        await callback.message.edit_text("♻️ Перезапуск сайта запущен.")
    await callback.answer("Перезапуск сайта запущен", show_alert=True)


@router.callback_query(F.data.startswith("site_status:cancel:"))
async def cancel_restart(callback: CallbackQuery, site_status_chat_id: int) -> None:
    if not await _require_staff_chat(callback, site_status_chat_id):
        return
    confirmation = _confirmation(callback, "cancel")
    if not confirmation or callback.from_user.id != confirmation[0]:
        await callback.answer("Кнопка недоступна", show_alert=True)
        return
    if callback.message:
        await callback.message.edit_text("Перезапуск отменён.")
    await callback.answer()
