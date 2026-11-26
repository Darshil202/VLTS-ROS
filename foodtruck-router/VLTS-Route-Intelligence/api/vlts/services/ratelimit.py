"""Tiny in-memory brute-force guard for the login endpoint (per e-mail and per IP).
Per-process: fine for the single uvicorn worker used here; move to Redis if you ever scale out."""
import time
from collections import defaultdict, deque

from fastapi import HTTPException

from vlts.core.config import settings

_failures: dict[str, deque] = defaultdict(deque)


def _prune(key: str, now: float) -> deque:
    q = _failures[key]
    window = settings.login_lock_minutes * 60
    while q and now - q[0] > window:
        q.popleft()
    return q


def check_login_allowed(*keys: str) -> None:
    now = time.time()
    for key in keys:
        if len(_prune(key, now)) >= settings.login_max_failures:
            retry = int(settings.login_lock_minutes * 60 - (now - _failures[key][0])) + 1
            raise HTTPException(429, "Too many failed login attempts. Try again later.", headers={"Retry-After": str(retry)})


def register_failure(*keys: str) -> None:
    now = time.time()
    for key in keys:
        _prune(key, now).append(now)


def clear(*keys: str) -> None:
    for key in keys:
        _failures.pop(key, None)


def reset_all() -> None:  # used by tests
    _failures.clear()
