import hmac

from fastapi import FastAPI, HTTPException, Request

from app.core.config import get_settings
from app.dashboard.routes import router as dashboard_router

app = FastAPI(title="Course Finder", version="0.2.0")
app.include_router(dashboard_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/telegram/webhook", include_in_schema=False)
async def telegram_webhook(request: Request):
    settings = get_settings()
    supplied = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
    if not settings.bot_token or not settings.webhook_secret or not hmac.compare_digest(supplied, settings.webhook_secret):
        raise HTTPException(status_code=403, detail="Forbidden")
    from aiogram import Bot
    from aiogram.types import Update
    from app.bot.runner import create_dispatcher

    # Reuse the dispatcher across updates; create lazily so polling is independent.
    if not hasattr(app.state, "dispatcher"):
        app.state.dispatcher = create_dispatcher()
    bot = Bot(settings.bot_token)
    try:
        update = Update.model_validate(await request.json(), context={"bot": bot})
        await app.state.dispatcher.feed_update(bot, update)
    finally:
        await bot.session.close()
    return {"ok": True}
