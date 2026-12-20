from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo


def next_delivery(time_text: str, timezone_name: str, now: datetime | None = None) -> datetime:
    """Next valid local wall time; skip nonexistent times, use first ambiguous occurrence."""
    now = now or datetime.now(timezone.utc)
    zone = ZoneInfo(timezone_name)
    hour, minute = map(int, time_text.split(":"))
    local_now = now.astimezone(zone)
    for offset in range(370):
        date = local_now.date() + timedelta(days=offset)
        candidate = datetime.combine(date, time(hour, minute), tzinfo=zone).replace(fold=0)
        utc = candidate.astimezone(timezone.utc)
        if utc.astimezone(zone).replace(tzinfo=None) != candidate.replace(tzinfo=None):
            continue
        if utc > now:
            return utc
    raise ValueError("Could not determine next delivery")
