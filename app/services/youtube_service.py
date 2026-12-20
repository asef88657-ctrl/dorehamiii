import logging

import httpx

# httpx INFO logs include request URLs; YouTube API keys are query parameters.
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)


class YouTubeError(Exception):
    pass


class QuotaExceeded(YouTubeError):
    pass


async def search_youtube(query: str, api_key: str, client: httpx.AsyncClient) -> list[dict]:
    if not api_key:
        raise YouTubeError("کلید YouTube تنظیم نشده است.")
    found = {}
    try:
        for language in ("fa", "en"):
            response = await client.get("https://www.googleapis.com/youtube/v3/search", params={
                "part": "snippet", "type": "video", "q": query + " tutorial course",
                "relevanceLanguage": language, "maxResults": 5, "key": api_key,
            })
            if response.status_code == 403 and "quotaExceeded" in response.text:
                raise QuotaExceeded("سهمیه جست‌وجوی YouTube تمام شده است؛ بعداً تلاش کنید.")
            response.raise_for_status()
            for item in response.json().get("items", []):
                video_id = item.get("id", {}).get("videoId")
                if video_id and video_id not in found:
                    snippet = item["snippet"]
                    found[video_id] = {"video_id": video_id, "title": snippet["title"][:500],
                                       "channel": snippet["channelTitle"][:255], "language": "unknown"}
        if found:
            response = await client.get("https://www.googleapis.com/youtube/v3/videos", params={
                "part": "statistics,contentDetails,snippet", "id": ",".join(found), "key": api_key,
            })
            if response.status_code == 403 and "quotaExceeded" in response.text:
                raise QuotaExceeded("سهمیه YouTube تمام شده است؛ بعداً تلاش کنید.")
            response.raise_for_status()
            for item in response.json().get("items", []):
                data = found.get(item["id"])
                if data is None:
                    continue
                stats = item.get("statistics", {})
                data["views"] = int(stats["viewCount"]) if "viewCount" in stats else None
                data["likes"] = int(stats["likeCount"]) if "likeCount" in stats else None
                data["duration"] = item.get("contentDetails", {}).get("duration")
                lang = item.get("snippet", {}).get("defaultAudioLanguage") or item.get("snippet", {}).get("defaultLanguage", "")
                data["language"] = lang.split("-")[0] if lang else "unknown"
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        raise YouTubeError("ارتباط با YouTube ناموفق بود؛ بعداً تلاش کنید.") from exc
    return list(found.values())
