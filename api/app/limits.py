import time
from collections import defaultdict, deque

from app.config import get_settings


class LiveRateLimiter:
    def __init__(self) -> None:
        self._by_ip: dict[str, deque[float]] = defaultdict(deque)
        self._daily: deque[float] = deque()

    def check_and_consume(self, client_ip: str) -> tuple[bool, str | None]:
        settings = get_settings()
        if not settings.live_mode_enabled:
            return False, "Live mode is currently disabled. Use replay mode."

        now = time.time()
        day_cutoff = now - 86400
        while self._daily and self._daily[0] < day_cutoff:
            self._daily.popleft()
        if len(self._daily) >= settings.max_live_runs_per_day:
            return False, "Daily live run quota reached. Switch to replay mode."

        hour_cutoff = now - 3600
        ip_q = self._by_ip[client_ip]
        while ip_q and ip_q[0] < hour_cutoff:
            ip_q.popleft()
        if len(ip_q) >= settings.max_live_runs_per_ip_hour:
            return False, "Hourly per-visitor live run limit reached. Switch to replay mode."

        self._daily.append(now)
        ip_q.append(now)
        return True, None


rate_limiter = LiveRateLimiter()
