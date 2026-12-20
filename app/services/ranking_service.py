"""Conservative, explainable scoring; no invented metrics."""
import math
import re


def score(title: str, query: str, views: int | None = None) -> tuple[float | None, float]:
    words = set(re.findall(r"\w+", query.casefold()))
    tokens = set(re.findall(r"\w+", title.casefold()))
    metrics = []
    if words:
        metrics.append((0.35, len(words & tokens) / len(words)))
    if views is not None and views >= 0:
        metrics.append((0.20, min(math.log10(views + 1) / 7, 1)))
    weight = sum(w for w, _ in metrics)
    return (round(100 * sum(w * x for w, x in metrics) / weight, 1) if weight else None,
            round(weight * 100, 1))
