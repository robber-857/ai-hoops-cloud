"""Persistent aliases for source-verified exercise lookups."""
from collections.abc import Iterable
from hashlib import sha256
import logging

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.orm import Session

from app.models.exercise_activity_alias import ExerciseActivityAlias as Alias
from app.services.activity_catalog import ACTIVITIES, normalize_name
from app.services.activity_web_lookup import eligible_label

logger = logging.getLogger(__name__)


def shared_matches(db: Session, names: Iterable[str], verified: dict[str, str] | None = None) -> dict[str, str]:
    """Batch read. Only the lesson writer supplies server-verified search results.

    Store a digest rather than copying coach-entered free text into a shared
    table. The catalog continues to own the references, labels and energy rules.
    """
    keys = {normalize_name(name) for name in names if eligible_label(name)}
    if not keys:
        return {}
    by_hash = {sha256(key.encode()).hexdigest(): key for key in keys}
    fresh = {}
    if verified:
        for digest, key in sorted(by_hash.items()):
            code = verified.get(key)
            if code in ACTIVITIES:
                source = ACTIVITIES[code]["generic"]
                fresh[digest] = dict(activity_code=code, reference_code=source["code"],
                                     reference_url=source["url"])

    matches = {}
    try:
        # Keep drafts usable during the short interval before migration 0018.
        with db.begin_nested():
            if fresh:
                # Concurrent saves choose the first verified mapping. Ordering
                # hashes consistently also avoids opposite-order insert locks.
                db.execute(insert(Alias).values([
                    dict(name_hash=digest, **values) for digest, values in fresh.items()
                ]).on_conflict_do_nothing(index_elements=[Alias.name_hash]))
            rows = db.scalars(select(Alias).where(Alias.name_hash.in_(by_hash.keys())))
            for row in rows:
                source = ACTIVITIES.get(row.activity_code, {}).get("generic")
                if not source or (row.reference_code, row.reference_url) != (source["code"], source["url"]):
                    # A retired or redefined standard needs a new verified search.
                    if row.name_hash not in fresh:
                        continue
                    replacement = fresh[row.name_hash]
                    row.activity_code = replacement["activity_code"]
                    row.reference_code = replacement["reference_code"]
                    row.reference_url = replacement["reference_url"]
                    row.verified_at = func.now()
                matches[by_hash[row.name_hash]] = row.activity_code
    except ProgrammingError as exc:
        if getattr(exc.orig, "sqlstate", None) != "42P01":
            raise
        logger.warning("Shared activity catalog awaits migration 0018")
        return {key: verified[key] for key in keys if verified and verified.get(key) in ACTIVITIES}
    return matches
