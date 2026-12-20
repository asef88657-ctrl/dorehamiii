import hashlib
import json
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy.orm import Session

from app.database.models import SearchCache
from app.services.ranking_service import score
from app.services.youtube_service import search_youtube


async def search(session: Session, query: str, api_key: str, client: httpx.AsyncClient) -> list[dict]:
    query = " ".join(query.split())
    if not 2 <= len(query) <= 200:
        raise ValueError("عبارت جست‌وجو باید بین ۲ تا ۲۰۰ نویسه باشد.")
    key = hashlib.sha256(query.casefold().encode()).hexdigest()
    cached = session.get(SearchCache, key)
    now = datetime.now(timezone.utc)
    expiry = cached.expires_at if cached else None
    if expiry is not None and expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    if cached and expiry > now:
        results = json.loads(cached.payload)
    else:
        results = await search_youtube(query, api_key, client)
        if cached is None:
            cached = SearchCache(key=key, payload="", expires_at=now)
            session.add(cached)
        cached.payload = json.dumps(results, ensure_ascii=False)
        cached.expires_at = now + timedelta(hours=12)
        session.commit()
    return sorted(results, key=lambda item: score(item["title"], query, item.get("views"))[0] or 0, reverse=True)
