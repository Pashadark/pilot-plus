from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup


def restart_confirmation(telegram_user_id: int, issued_at: int) -> InlineKeyboardMarkup:
    suffix = f"{telegram_user_id}:{issued_at}"
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="✅ Да, перезапустить",
                    callback_data=f"site_status:confirm:{suffix}",
                    style="danger",
                ),
                InlineKeyboardButton(
                    text="✖️ Отмена",
                    callback_data=f"site_status:cancel:{suffix}",
                ),
            ]
        ]
    )
