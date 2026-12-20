import asyncio
from datetime import datetime, timezone
from types import SimpleNamespace

import httpx
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.bot.handlers import main as handlers
from app.database.models import Course, Delivery, LearningPlan, SearchHistory, User
from app.database.session import Base
from app.scheduler import tasks
from app.services.ranking_service import score
from app.services.search_service import search
from app.services.youtube_service import QuotaExceeded, search_youtube


def test_ranking_handles_missing_data():
    value, confidence = score("python tutorial", "python", None)
    assert value == 100 and confidence == 35
    assert score("title", "", None) == (None, 0)
    assert score("title", "title", 100)[1] == 55


def test_search_dedup_and_cache():
    calls = []
    def handler(request):
        calls.append(request)
        if request.url.path.endswith("/search"):
            return httpx.Response(200, json={"items": [{"id": {"videoId": "abc"}, "snippet": {"title": "Python", "channelTitle": "Teacher"}}]})
        return httpx.Response(200, json={"items": [{"id": "abc", "statistics": {"viewCount": "42"}, "contentDetails": {"duration": "PT4M"}, "snippet": {}}]})
    async def run():
        engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(engine)
        with sessionmaker(engine)() as db:
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                first = await search(db, "python", "key", client)
                second = await search(db, "python", "key", client)
        assert first == second and len(first) == 1 and first[0]["views"] == 42
        assert len(calls) == 3
    asyncio.run(run())


def test_youtube_quota():
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda request: httpx.Response(403, text="quotaExceeded"))) as client:
            try:
                await search_youtube("python", "key", client)
            except QuotaExceeded:
                return
            assert False, "quota error not detected"
    asyncio.run(run())


def test_membership_fails_closed(monkeypatch):
    monkeypatch.setattr(handlers, "get_settings", lambda: SimpleNamespace(required_channel="@example"))
    class Bot:
        async def get_chat_member(self, *args):
            raise RuntimeError("unavailable")
    assert asyncio.run(handlers.allowed(Bot(), 1)) is False


def test_scheduler_no_duplicate_and_restart(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(tasks, "SessionLocal", factory)
    async def yes(*args):
        return True
    monkeypatch.setattr(tasks, "allowed", yes)
    with factory() as db:
        user = User(telegram_id=123, preferred_language="fa", is_blocked=False)
        course = Course(video_id="abc", title="Course", channel="Teacher", language="unknown")
        db.add_all([user, course])
        db.flush()
        db.add(LearningPlan(user_id=user.id, course_id=course.id, delivery_time="10:00", timezone="UTC", active=True, next_delivery_at=datetime(2026, 1, 1, 10, tzinfo=timezone.utc)))
        db.commit()
    class Bot:
        calls = 0
        async def send_message(self, *args):
            self.calls += 1
            return SimpleNamespace(message_id=42)
    bot = Bot()
    now = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    asyncio.run(tasks.deliver_due(bot, now))
    asyncio.run(tasks.deliver_due(bot, now))
    assert bot.calls == 1
    with factory() as db:
        assert db.scalar(select(Delivery)).status == "sent"


def test_delete_data_cascades(tmp_path):
    from sqlalchemy import event
    engine = create_engine(f"sqlite:///{tmp_path / 'test.db'}")
    @event.listens_for(engine, "connect")
    def foreign_keys(connection, record):
        connection.execute("PRAGMA foreign_keys=ON")
    Base.metadata.create_all(engine)
    with sessionmaker(engine)() as db:
        user = User(telegram_id=11)
        db.add(user)
        db.flush()
        db.add(SearchHistory(user_id=user.id, query="test"))
        db.commit()
        db.delete(user)
        db.commit()
        assert db.scalar(select(SearchHistory)) is None


def test_next_delivery_respects_tomorrow_and_dst():
    from app.services.learning_service import next_delivery
    now = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    assert next_delivery("10:00", "UTC", now) == datetime(2026, 1, 2, 10, tzinfo=timezone.utc)
    # Amsterdam's 02:30 does not exist on the spring DST transition.
    before = datetime(2026, 3, 28, 23, tzinfo=timezone.utc)
    assert next_delivery("02:30", "Europe/Amsterdam", before) == datetime(2026, 3, 30, 0, 30, tzinfo=timezone.utc)


def test_dashboard_requires_credentials(monkeypatch):
    from fastapi.testclient import TestClient
    from app.dashboard import routes
    from app.main import app
    monkeypatch.setattr(routes, "get_settings", lambda: SimpleNamespace(dashboard_username="admin", dashboard_password="a-very-long-password"))
    routes._attempts.clear()
    client = TestClient(app)
    assert client.get("/dashboard").status_code == 401
    assert client.get("/dashboard", auth=("admin", "wrong")).status_code == 401


def test_uncertain_send_is_not_retried(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(tasks, "SessionLocal", factory)
    async def yes(*args):
        return True
    monkeypatch.setattr(tasks, "allowed", yes)
    with factory() as db:
        user = User(telegram_id=123, preferred_language="fa", is_blocked=False)
        course = Course(video_id="x", title="Title", channel="Teacher", language="unknown")
        db.add_all([user, course])
        db.flush()
        db.add(LearningPlan(user_id=user.id, course_id=course.id, delivery_time="10:00", timezone="UTC", active=True, next_delivery_at=datetime(2026, 1, 1, 10, tzinfo=timezone.utc)))
        db.commit()
    class Bot:
        calls = 0
        async def send_message(self, *args):
            self.calls += 1
            raise TimeoutError()
    bot = Bot()
    now = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    asyncio.run(tasks.deliver_due(bot, now))
    asyncio.run(tasks.deliver_due(bot, now))
    with factory() as db:
        assert db.scalar(select(Delivery)).status == "unknown"
    assert bot.calls == 1


def test_webhook_rejects_without_secret(monkeypatch):
    from fastapi.testclient import TestClient
    from app.core.config import get_settings
    from app.main import app
    monkeypatch.setenv("BOT_TOKEN", "")
    monkeypatch.setenv("WEBHOOK_SECRET", "")
    get_settings.cache_clear()
    assert TestClient(app).post("/telegram/webhook", json={}).status_code == 403
    get_settings.cache_clear()


def test_register_creates_and_updates_user(monkeypatch):
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(handlers, "SessionLocal", factory)
    tg = SimpleNamespace(id=123, username="first", first_name="A", last_name=None)
    assert handlers.register(tg) is False
    tg.username = "updated"
    assert handlers.register(tg) is False
    with factory() as db:
        users = db.scalars(select(User)).all()
        assert len(users) == 1 and users[0].username == "updated"


def test_dashboard_valid_login(monkeypatch):
    from fastapi.testclient import TestClient
    from app.dashboard import routes
    from app.main import app
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    monkeypatch.setattr(routes, "SessionLocal", sessionmaker(engine, expire_on_commit=False))
    monkeypatch.setattr(routes, "get_settings", lambda: SimpleNamespace(dashboard_username="admin", dashboard_password="a-very-long-password"))
    routes._attempts.clear()
    response = TestClient(app).get("/dashboard", auth=("admin", "a-very-long-password"))
    assert response.status_code == 200
    assert "داشبورد" in response.text
    assert response.headers["cache-control"] == "no-store"
