from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.config import Settings
from app.database.session import make_engine
from app.main import app


def test_health_is_liveness_only():
    response = TestClient(app).get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_configuration_from_environment(monkeypatch):
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DATABASE_URL", "sqlite:///:memory:")
    settings = Settings(_env_file=None)
    assert settings.app_env == "test"
    assert settings.database_url == "sqlite:///:memory:"


def test_sqlite_connection():
    engine = make_engine("sqlite:///:memory:")
    with engine.connect() as connection:
        assert connection.execute(text("SELECT 1")).scalar_one() == 1
    engine.dispose()
