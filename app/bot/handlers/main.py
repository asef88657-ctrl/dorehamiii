import asyncio
from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx
from aiogram import F, Router
from aiogram.filters import Command, CommandStart
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message
from sqlalchemy import delete, func, select

from app.core.config import get_settings
from app.database.models import Course, Delivery, LearningPlan, SearchHistory, User
from app.database.session import SessionLocal
from app.services.learning_service import next_delivery
from app.services.ranking_service import score
from app.services.search_service import search
from app.services.youtube_service import YouTubeError

router = Router()
_last_search: dict[int, float] = {}


def register(tg):
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.telegram_id == tg.id))
        if not user:
            user = User(telegram_id=tg.id)
            db.add(user)
        user.username, user.first_name, user.last_name = tg.username, tg.first_name, tg.last_name
        db.commit()
        return user.is_blocked


async def allowed(bot, tg_id: int) -> bool:
    settings = get_settings()
    if not settings.required_channel:
        return True
    try:
        member = await bot.get_chat_member(settings.required_channel, tg_id)
        return member.status in {"member", "administrator", "creator"} or (
            member.status == "restricted" and bool(member.is_member))
    except Exception:
        # Fail closed if Telegram cannot verify membership.
        return False


async def gate(message: Message) -> bool:
    if not message.from_user or message.chat.type != "private":
        return False
    if register(message.from_user):
        await message.answer("حساب شما مسدود است. با پشتیبانی تماس بگیرید.")
        return False
    if not await allowed(message.bot, message.from_user.id):
        link = get_settings().required_channel_url
        await message.answer("ابتدا عضو کانال شوید و سپس /start را بفرستید." + (f"\n{link}" if link else ""))
        return False
    return True


@router.message(CommandStart())
async def start(message: Message):
    if await gate(message):
        await message.answer("سلام! برای جست‌وجو بنویسید:\n/search python\n"
                             "برای راهنما /help و برای برنامه‌ها /plans را بزنید.")


@router.message(Command("help"))
async def help_command(message: Message):
    if await gate(message):
        await message.answer("/search موضوع — جست‌وجو\n/plan شناسه ساعت منطقه‌زمانی — یادآوری یک ویدیو\n"
                             "مثال: /plan 1 18:30 Asia/Tehran\n/plans — برنامه‌ها\n"
                             "/pause شناسه و /resume شناسه — توقف یا ادامه\n"
                             "/done شناسه — ثبت پایان\n/delete_my_data — حذف اطلاعات شخصی")


@router.message(Command("search"))
async def search_command(message: Message):
    if not await gate(message):
        return
    user_id = message.from_user.id
    query = (message.text or "").partition(" ")[2].strip()
    if not 2 <= len(query) <= 200:
        await message.answer("مثال: /search آموزش پایتون (۲ تا ۲۰۰ نویسه)")
        return
    now = asyncio.get_running_loop().time()
    if now - _last_search.get(user_id, -100) < 10:
        await message.answer("لطفاً ۱۰ ثانیه بین جست‌وجوها فاصله بگذارید.")
        return
    _last_search[user_id] = now
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            with SessionLocal() as db:
                results = await search(db, query, get_settings().youtube_api_key, client)
                user = db.scalar(select(User).where(User.telegram_id == user_id))
                db.add(SearchHistory(user_id=user.id, query=query))
                cards = []
                for item in results:
                    course = db.scalar(select(Course).where(Course.video_id == item["video_id"]))
                    if not course:
                        course = Course(**item)
                        db.add(course)
                        db.flush()
                    rating, confidence = score(course.title, query, course.views)
                    cards.append((course.id, course.title, course.channel, course.language,
                                  course.views, course.video_id, rating, confidence))
                db.commit()
    except (YouTubeError, httpx.HTTPError):
        await message.answer("جست‌وجو در دسترس نیست یا سهمیه YouTube تمام شده است؛ بعداً تلاش کنید.")
        return
    if not cards:
        await message.answer("نتیجه‌ای یافت نشد.")
        return
    await message.answer("نتایج ویدیویی (زبان بر اساس اطلاعات YouTube، نه تشخیص قطعی):")
    for cid, title, channel, lang, views, video_id, rating, confidence in cards:
        await message.answer(f"{title}\nکانال: {channel}\nزبان: {lang}\nبازدید: {views if views is not None else 'نامشخص'}\n"
                             f"امتیاز: {rating if rating is not None else 'نامشخص'} | پوشش داده: {confidence}%\n"
                             f"شناسه برای برنامه: {cid}\nhttps://www.youtube.com/watch?v={video_id}")


@router.message(Command("plan"))
async def plan_command(message: Message):
    if not await gate(message):
        return
    parts = (message.text or "").split()
    try:
        if len(parts) != 4:
            raise ValueError
        course_id = int(parts[1])
        time = datetime.strptime(parts[2], "%H:%M").strftime("%H:%M")
        ZoneInfo(parts[3])
        with SessionLocal() as db:
            course = db.get(Course, course_id)
            if not course:
                raise ValueError
            user = db.scalar(select(User).where(User.telegram_id == message.from_user.id))
            plan = LearningPlan(user_id=user.id, course_id=course_id, delivery_time=time, timezone=parts[3], active=True, next_delivery_at=next_delivery(time, parts[3]))
            db.add(plan)
            db.commit()
            plan_id = plan.id
    except (ValueError, ZoneInfoNotFoundError):
        await message.answer("نمونه صحیح: /plan 1 18:30 Asia/Tehran؛ شناسه باید از نتیجه جست‌وجو باشد.")
        return
    await message.answer(f"یادآوری یک‌باره ثبت شد. شناسه برنامه: {plan_id}")


@router.message(Command("plans"))
async def plans(message: Message):
    if not await gate(message):
        return
    with SessionLocal() as db:
        rows = db.execute(select(LearningPlan, Course).join(Course, LearningPlan.course_id == Course.id)
                          .join(User, LearningPlan.user_id == User.id).where(User.telegram_id == message.from_user.id)).all()
        lines = [f"{plan.id}: {course.title} | {plan.delivery_time} {plan.timezone} | {'فعال' if plan.active else 'متوقف'}" for plan, course in rows]
    await message.answer("\n".join(lines) if lines else "برنامه‌ای ندارید.")


@router.message(Command("pause", "resume", "done"))
async def update_plan(message: Message):
    if not await gate(message):
        return
    parts = (message.text or "").split()
    command = parts[0].split("@")[0]
    if len(parts) != 2 or not parts[1].isdigit():
        await message.answer("شناسه برنامه را وارد کنید؛ مثال: /pause 1")
        return
    with SessionLocal() as db:
        plan = db.scalar(select(LearningPlan).join(User, LearningPlan.user_id == User.id)
                         .where(LearningPlan.id == int(parts[1]), User.telegram_id == message.from_user.id))
        if not plan:
            await message.answer("برنامه پیدا نشد.")
            return
        delivery = db.scalar(select(Delivery).where(Delivery.plan_id == plan.id))
        if command == "/done":
            if not delivery or delivery.status != "sent":
                await message.answer("ابتدا یادآوری باید ارسال شده باشد.")
                return
            delivery.status = "completed"
            from app.database.models import now_utc
            delivery.completed_at = now_utc()
            plan.active = False
        else:
            plan.active = command == "/resume"
        db.commit()
    await message.answer("تغییر ثبت شد.")


@router.message(Command("delete_my_data"))
async def delete_data(message: Message):
    if not message.from_user or message.chat.type != "private":
        return
    keyboard = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="تأیید حذف", callback_data="delete_confirm")]])
    await message.answer("اطلاعات حساب، جست‌وجوها و برنامه‌ها حذف می‌شوند. تأیید می‌کنید؟", reply_markup=keyboard)


@router.callback_query(F.data == "delete_confirm")
async def delete_confirm(callback: CallbackQuery):
    if not callback.message or callback.message.chat.type != "private":
        await callback.answer()
        return
    with SessionLocal() as db:
        db.execute(delete(User).where(User.telegram_id == callback.from_user.id))
        db.commit()
    _last_search.pop(callback.from_user.id, None)
    await callback.answer("حذف شد")
    await callback.message.answer("اطلاعات شخصی شما حذف شد. با /start می‌توانید دوباره ثبت‌نام کنید.")


@router.message(Command("admin"))
async def admin(message: Message):
    if not message.from_user or message.chat.type != "private" or message.from_user.id not in get_settings().admins:
        return
    with SessionLocal() as db:
        users = db.scalar(select(func.count()).select_from(User))
        searches = db.scalar(select(func.count()).select_from(SearchHistory))
        courses = db.scalar(select(func.count()).select_from(Course))
    await message.answer(f"آمار: کاربران {users} | جست‌وجوها {searches} | ویدیوها {courses}")
