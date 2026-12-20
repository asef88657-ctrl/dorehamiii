"""Read-only dashboard; protect with HTTPS and a private network in production."""
import hashlib
import hmac
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import HTMLResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from fastapi.templating import Jinja2Templates
from sqlalchemy import func, select

from app.core.config import get_settings
from app.database.models import Course, LearningPlan, SearchHistory, User
from app.database.session import SessionLocal

router = APIRouter()
security = HTTPBasic(auto_error=False)
templates = Jinja2Templates(directory=str(Path(__file__).parent / "templates"))
_attempts: dict[str, deque[float]] = {}


def digest(value: str) -> bytes:
    return hashlib.sha256(value.encode()).digest()


def authenticate(request: Request, credentials: HTTPBasicCredentials | None = Depends(security)):
    settings = get_settings()
    if not settings.dashboard_username or len(settings.dashboard_password) < 16:
        raise HTTPException(status_code=503, detail="Dashboard is not configured")
    ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    if len(_attempts) > 10000:
        _attempts.clear()
    attempts = _attempts.setdefault(ip, deque())
    while attempts and attempts[0] < now - 60:
        attempts.popleft()
    if len(attempts) >= 10:
        raise HTTPException(status_code=429, detail="Too many attempts")
    valid = credentials is not None and hmac.compare_digest(digest(credentials.username), digest(settings.dashboard_username))
    valid_password = credentials is not None and hmac.compare_digest(digest(credentials.password), digest(settings.dashboard_password))
    if not (valid and valid_password):
        attempts.append(now)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized", headers={"WWW-Authenticate": "Basic"})
    attempts.clear()


@router.get("/dashboard", response_class=HTMLResponse, dependencies=[Depends(authenticate)])
def dashboard(request: Request):
    with SessionLocal() as db:
        stats = {
            "users": db.scalar(select(func.count()).select_from(User)),
            "searches": db.scalar(select(func.count()).select_from(SearchHistory)),
            "courses": db.scalar(select(func.count()).select_from(Course)),
            "plans": db.scalar(select(func.count()).select_from(LearningPlan).where(LearningPlan.active.is_(True))),
        }
        users = db.scalars(select(User).order_by(User.created_at.desc()).limit(10)).all()
        courses = db.scalars(select(Course).order_by(Course.created_at.desc()).limit(10)).all()
        week = datetime.now(timezone.utc) - timedelta(days=7)
        recent_users = db.scalar(select(func.count()).select_from(User).where(User.created_at >= week))
        return templates.TemplateResponse(request=request, name="dashboard.html", context={"stats": stats, "users": users, "courses": courses, "recent_users": recent_users}, headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"})
