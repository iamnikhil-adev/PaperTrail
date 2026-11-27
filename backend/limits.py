"""Daily usage limits, so a mistake or a stranger cannot run up model usage."""

import json
import threading
from datetime import datetime, timezone
from pathlib import Path

import config

_lock = threading.Lock()


class LimitReached(Exception):
    pass


def consume(kind: str, amount: int = 1) -> None:
    """Count `amount` against today's allowance, or raise LimitReached.

    `kind` is "questions", "uploads" or "pages". A limit of 0 means unlimited.
    Days start at midnight UTC.
    """
    limit = config.DAILY_LIMITS[kind]

    if not limit:
        return

    path = Path(config.CHROMA_DIR) / "usage.json"
    today = datetime.now(timezone.utc).date().isoformat()

    with _lock:
        try:
            usage = json.loads(path.read_text())
        except FileNotFoundError:
            usage = {}

        if usage.get("date") != today:
            usage = {"date": today}

        used = usage.get(kind, 0)

        if used + amount > limit:
            raise LimitReached(
                f"Daily limit reached: {used} of {limit} {kind} used today. "
                "It resets at midnight UTC."
            )

        usage[kind] = used + amount
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(usage))
