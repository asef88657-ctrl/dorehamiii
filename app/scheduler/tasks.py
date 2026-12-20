"""Single-worker one-shot reminders. Ambiguous sends are never automatically retried."""
import asyncio
import logging
from datetime import datetime, timezone

from aiogram import Bot
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.bot.handlers.main import allowed
from app.core.config import get_settings
from app.database.models import Course, Delivery, LearningPlan, User
from app.database.session import SessionLocal

logger = logging.getLogger(__name__)


async def deliver_due(bot: Bot, now: datetime | None = None):
    now = now or datetime.now(timezone.utc)
    with SessionLocal() as db:
        plans = db.execute(select(LearningPlan, User, Course).join(User, LearningPlan.user_id == User.id)
                           .join(Course, LearningPlan.course_id == Course.id)
                           .where(LearningPlan.active.is_(True), User.is_blocked.is_(False))).all()
        candidates = [(p.id, p.next_delivery_at, u.telegram_id, c.title, c.video_id) for p, u, c in plans]
    for plan_id, next_at, telegram_id, title, video_id in candidates:
        if next_at.tzinfo is None:
            next_at = next_at.replace(tzinfo=timezone.utc)
        if now < next_at:
            continue
        if not await allowed(bot, telegram_id):
            continue
        with SessionLocal() as db:
            plan = db.get(LearningPlan, plan_id)
            if not plan or not plan.active:
                continue
            db.add(Delivery(plan_id=plan_id, status="claimed"))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                continue
        try:
            message = await bot.send_message(telegram_id, f"یادآوری یادگیری: {title}\nhttps://www.youtube.com/watch?v={video_id}\nپس از پایان: /done {plan_id}")
        except Exception:
            # A timeout can mean Telegram accepted the message. Never blindly resend.
            logger.warning("Delivery outcome unknown for plan %s", plan_id)
            with SessionLocal() as db:
                delivery = db.scalar(select(Delivery).where(Delivery.plan_id == plan_id))
                if delivery:
                    delivery.status = "unknown"
                    db.commit()
            continue
        with SessionLocal() as db:
            delivery = db.scalar(select(Delivery).where(Delivery.plan_id == plan_id))
            if delivery:
                delivery.status = "sent"
                delivery.message_id = message.message_id
                db.commit()


async def main():
    token = get_settings().bot_token
    if not token:
        raise SystemExit("BOT_TOKEN is required")
    bot = Bot(token)
    scheduler = AsyncIOScheduler(timezone="UTC")
    scheduler.add_job(deliver_due, "interval", seconds=30, args=[bot], max_instances=1, coalesce=True)
    scheduler.start()
    try:
        await asyncio.Event().wait()
    finally:
        scheduler.shutdown(wait=False)
        await bot.session.close()


if __name__ == "__main__":
    logging.basicConfig(level=logging.WARNING)
    asyncio.run(main())
