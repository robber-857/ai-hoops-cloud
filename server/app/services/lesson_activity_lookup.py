"""Bound optional web lookups to authorized, active session edits."""
from collections import OrderedDict, deque
from concurrent.futures import ThreadPoolExecutor, wait
import logging
import re
from threading import Lock
from time import monotonic

from sqlalchemy import select

from app.core.config import settings
from app.models.camp_lesson import CampLessonRevision
from app.models.user import User
from app.services.activity_catalog import normalize_name
from app.services.activity_web_lookup import lookup_activity
from app.services.camp_lesson_service import resolve_lesson_items

logger = logging.getLogger(__name__)
_requests = OrderedDict()
_lock = Lock()
_workers = ThreadPoolExecutor(max_workers=4, thread_name_prefix="activity-search")


def _allow_request(coach_id):
    now = monotonic()
    with _lock:
        recent = _requests.setdefault(coach_id, deque())
        _requests.move_to_end(coach_id)
        if len(_requests) > 2048:
            _requests.popitem(last=False)
        while recent and recent[0] <= now - 3600:
            recent.popleft()
        if len(recent) >= 40:
            return False
        recent.append(now)
        return True


def _search(names, coach_id):
    # Do not let a provider outage add a separate timeout for every exercise.
    futures = {
        _workers.submit(lookup_activity, name, allow_request=lambda: _allow_request(coach_id)): key
        for key, name in names.items()
    }
    completed, pending = wait(futures, timeout=16)
    for future in pending:
        future.cancel()
    matches = {}
    for future in completed:
        try:
            result = future.result()
            if result:
                matches[futures[future]] = result["code"]
        except Exception as exc:
            # This is an optional enhancement. Keep the draft and never log the label.
            logger.warning("Lesson activity lookup unavailable (%s)", type(exc).__name__)
    return matches


def web_matches_for_save(service, user, class_id, lesson_id, payload):
    """Read-only preflight for a PUT. The writer repeats access and version checks under lock."""
    if not settings.activity_web_lookup_enabled or not settings.training_assistant_api_key:
        return {}
    row = service._lesson(user, class_id, lesson_id)
    ids = {p["student_public_id"] for p in row.roster}
    if row.version != payload.expected_version or ids != {str(p.student_public_id) for p in payload.participants}:
        return {}
    items = resolve_lesson_items(
        [i.model_dump(mode="json") for i in payload.items], row.content["items"], db=service.db,
    )
    unknown = [i["name"] for i in items if not i.get("activity_code") and i.get("match_type") != "off"
               and i["actual_minutes"] is not None and float(i["actual_minutes"]) > 0]
    if not unknown or service.db.scalar(select(CampLessonRevision.id).where(
        CampLessonRevision.public_id == payload.request_id
    )):
        return {}
    people = service.db.execute(select(User.nickname, User.username).where(User.public_id.in_(ids))).all()
    private_names = {normalize_name(part) for name in [
        *(p["name"] for p in row.roster), *(s for person in people for s in person),
        user.nickname, user.username,
    ] if name for part in re.split(r"\s+", name) if len(normalize_name(part)) >= 2}
    names = {}
    for name in unknown:
        key = normalize_name(name)
        if key and not any(person in key for person in private_names):
            names.setdefault(key, name)
    if not names:
        return {}
    coach_id = user.id
    # The HTTP handler has made only reads. Release its connection before external I/O.
    service.db.rollback()
    return _search(names, coach_id)
