import asyncio
import logging

from aiogram import Bot, Dispatcher

from app.bot.handlers.main import router
from app.core.config import get_settings


def create_dispatcher() -> Dispatcher:
    dp = Dispatcher()
    dp.include_router(router)
    return dp


async def main():
    token = get_settings().bot_token
    if not token:
        raise SystemExit("BOT_TOKEN is required")
    bot = Bot(token)
    try:
        await bot.delete_webhook(drop_pending_updates=False)
        await create_dispatcher().start_polling(bot)
    finally:
        await bot.session.close()


if __name__ == "__main__":
    logging.basicConfig(level=logging.WARNING)
    asyncio.run(main())
