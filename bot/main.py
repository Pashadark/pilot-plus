import asyncio

from aiogram import Bot, Dispatcher
from aiogram.fsm.storage.redis import RedisStorage

from bot.config import Settings
from bot.handlers.start import router as start_router
from bot.handlers.customer import router as customer_router
from bot.handlers.rentals import router as rentals_router
from bot.handlers.staff import router as staff_router
from bot.handlers.staff_operations import router as staff_operations_router
from bot.handlers.notification_actions import router as notification_actions_router
from bot.handlers.site_status import router as site_status_router
from bot.services.pilot_api import PilotApiClient
from bot.services.notifications import notification_worker
from bot.services.site_status import SiteStatusService


async def main() -> None:
    settings = Settings()
    bot = Bot(token=settings.telegram_bot_token.get_secret_value())
    storage = RedisStorage.from_url(str(settings.redis_url))
    dispatcher = Dispatcher(storage=storage)
    dispatcher.include_router(start_router)
    dispatcher.include_router(customer_router)
    dispatcher.include_router(rentals_router)
    dispatcher.include_router(staff_operations_router)
    dispatcher.include_router(site_status_router)
    dispatcher.include_router(notification_actions_router)
    dispatcher.include_router(staff_router)
    api = PilotApiClient(str(settings.pilot_api_base_url), settings.pilot_bot_service_token.get_secret_value(), timeout=settings.request_timeout_seconds)
    site_status = SiteStatusService(
        url=str(settings.site_status_url),
        control_dir=settings.supapro_control_dir,
        state_path=settings.site_status_state_path,
        restart_admin_ids=settings.site_restart_admin_id_set,
    )
    stop_event = asyncio.Event()
    worker = asyncio.create_task(notification_worker(bot, api, stop_event, settings.pilot_staff_chat_id, audience="STAFF"))
    try:
        await dispatcher.start_polling(
            bot,
            pilot_api=api,
            site_status_service=site_status,
            site_status_chat_id=settings.pilot_staff_chat_id,
        )
    finally:
        stop_event.set()
        await worker
        await site_status.close()
        await api.close()
        await storage.close()
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
