"""Register the HTTPS endpoint without placing the bot token on the command line."""
import asyncio
import os
from urllib.parse import urlparse

from aiogram import Bot
from dotenv import load_dotenv

from app.core.config import get_settings


async def main():
    load_dotenv()
    url = os.getenv("WEBHOOK_URL", "")
    settings = get_settings()
    if urlparse(url).scheme != "https" or not settings.bot_token or not settings.webhook_secret:
        raise SystemExit("Configure BOT_TOKEN, WEBHOOK_SECRET, and an HTTPS WEBHOOK_URL")
    bot = Bot(settings.bot_token)
    try:
        await bot.set_webhook(url, secret_token=settings.webhook_secret)
        print("Webhook registered.")
    finally:
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
