from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models.camp_lesson import CampLesson, CampLessonRevision
from app.models.camp_plan import CampPlan
from app.models.camp_class import CampClass
from app.models.class_member import ClassMember
from app.models.user import User
from app.schemas.camp_lesson import (
    MAX_LESSON_MINUTES,
    minutes_as_seconds,
    seconds_as_minutes,
    LessonContent,
    LessonRead,
    LessonsRead,
    LessonSummary,
    LessonHistory,
    LessonHistoryEntry,
)
from app.services.camp_plan_service import CampPlanService
from app.services.display_names import staff_display_name
from app.services.exercise_energy_service import resolve_activity
from app.services.activity_catalog import ACTIVITIES, normalize_name
from app.services.shared_activity_catalog import shared_matches


def _initial_lesson_items(plan: CampPlan) -> list[dict]:
    # Plans allow finer precision and have no total limit. Leave incompatible
    # durations for the coach to fill in instead of blocking lesson creation.
    remaining_seconds = Decimal(MAX_LESSON_MINUTES * 60)
    items = []
    for activity in plan.items:
        planned = activity.get("duration_minutes")
        actual = None
        if planned is not None:
            if activity.get("seconds_per_set"):
                minutes = seconds_as_minutes(activity["seconds_per_set"] * (activity.get("sets") or 1))
            else:
                minutes = Decimal(str(planned)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            seconds = minutes_as_seconds(minutes)
            if 0 < seconds <= remaining_seconds:
                actual = format(minutes.normalize(), "f")
                remaining_seconds -= seconds
        item = dict(
            item_id=str(uuid4()),
            name=activity["name"],
            actual_minutes=actual,
            notes=activity.get("instructions"),
        )
        items.append(resolve_activity(item, activity.get("template_code")))
    return items


def apply_shared_matches(db, items, verified=None):
    """Fill only unresolved activities and keep the web attribution on reuse."""
    missing = [item for item in items if not item.get("activity_code") and item.get("match_type") != "off"]
    if not missing:
        return items
    matches = shared_matches(db, (i["name"] for i in missing), verified) if db is not None else verified
    if matches:
        for item in missing:
            code = matches.get(normalize_name(item["name"]))
            if code in ACTIVITIES:
                item.update(resolve_activity(dict(item, activity_code=code, match_type="web")))
    return items


def resolve_lesson_items(items, previous, web_matches=None, *, db=None):
    """Never accept a client-supplied web attribution or a stale automatic match."""
    saved = {i["item_id"]: i for i in previous}
    resolved = []
    for item in items:
        old = saved.get(item["item_id"], {})
        same_code = item.get("activity_code") == old.get("activity_code")
        same_name = item["name"] == old.get("name")
        if item.get("match_type") == "off":
            resolved.append(resolve_activity(item))
            continue
        if item.get("match_type") != "manual" and same_code and old.get("match_type") in ("web", "local"):
            if not same_name:
                item = dict(item, activity_code=None, intensity=None, match_type=None)
            else:
                item = dict(item, match_type=old["match_type"])
        elif item.get("activity_code"):
            item = dict(item, match_type="manual")
        else:
            item = dict(item, match_type=None)
        resolved.append(resolve_activity(item))
    return apply_shared_matches(db, resolved, web_matches)


class CampLessonService:
    def __init__(self, db: Session):
        self.db = db

    def _class(self, user, class_id):
        return CampPlanService(self.db)._class(user, class_id)

    def _lesson(self, user, class_id, lesson_id, lock=False):
        klass = self._class(user, class_id)
        stmt = select(CampLesson).where(
            CampLesson.class_id == klass.id, CampLesson.public_id == lesson_id
        )
        if lock:
            stmt = stmt.with_for_update().execution_options(populate_existing=True)
        row = self.db.scalar(stmt)
        if not row:
            raise HTTPException(404, "Lesson not found.")
        return row

    def _read(self, row, content=None, version=None, updated_at=None):
        klass = self.db.get(CampClass, row.class_id)
        # Resolve current human labels without changing stored attendance/history snapshots.
        people = self.db.scalars(
            select(User).where(
                User.public_id.in_([p["student_public_id"] for p in row.roster])
            )
        ).all()
        labels = {str(p.public_id): p for p in people}
        roster = [
            {
                **entry,
                "name": (
                    staff_display_name(labels[entry["student_public_id"]])
                    if entry["student_public_id"] in labels
                    else "Name not added"
                ),
                "contact": (
                    (
                        labels[entry["student_public_id"]].email
                        or labels[entry["student_public_id"]].phone_number
                    )
                    if entry["student_public_id"] in labels
                    else None
                ),
            }
            for entry in row.roster
        ]
        return LessonRead(
            **(content or row.content),
            public_id=row.public_id,
            class_public_id=klass.public_id,
            class_name=klass.name,
            version=version or row.version,
            source_plan=row.source_plan,
            roster=roster,
            updated_at=updated_at or row.updated_at
        )

    def create(self, user, class_id, payload):
        klass = self._class(user, class_id)
        original = payload.model_dump(mode="json")
        existing = self.db.scalar(
            select(CampLesson).where(CampLesson.public_id == payload.request_id)
        )
        if existing:
            if (
                existing.class_id != klass.id
                or existing.created_by_user_id != user.id
                or existing.creation_payload != original
            ):
                raise HTTPException(409, "Request ID already used for another lesson.")
            return self._read(existing)
        plan = self.db.scalar(
            select(CampPlan).where(
                CampPlan.public_id == payload.plan_public_id,
                CampPlan.class_id == klass.id,
                CampPlan.status == "published",
            )
        )
        if not plan:
            raise HTTPException(422, "Choose a published plan from this class.")
        stmt = (
            select(User)
            .join(ClassMember, ClassMember.user_id == User.id)
            .where(
                ClassMember.class_id == klass.id,
                ClassMember.member_role == "student",
                ClassMember.status == "active",
            )
            .order_by(User.id)
        )
        if plan.student_id:
            stmt = stmt.where(User.id == plan.student_id)
        students = self.db.scalars(stmt).all()
        if not students or len(students) > 300:
            raise HTTPException(
                422,
                "A lesson requires 1–300 active players in its plan recipient group.",
            )
        roster = [
            dict(student_public_id=str(s.public_id), name=staff_display_name(s))
            for s in students
        ]
        items = apply_shared_matches(self.db, _initial_lesson_items(plan))
        participants = [
            dict(
                student_public_id=s["student_public_id"],
                status="unconfirmed",
                notes=None,
                items=[dict(item_id=i["item_id"], minutes=None) for i in items],
            )
            for s in roster
        ]
        content = LessonContent(
            title=plan.title,
            held_on=payload.held_on,
            items=items,
            participants=participants,
        ).model_dump(mode="json")
        row = CampLesson(
            public_id=payload.request_id,
            class_id=klass.id,
            plan_id=plan.id,
            created_by_user_id=user.id,
            held_on=payload.held_on,
            version=1,
            content=content,
            source_plan=CampPlanService(self.db)._read(plan).model_dump(mode="json"),
            roster=roster,
            creation_payload=original,
        )
        try:
            self.db.add(row)
            self.db.flush()
            self.db.add(
                CampLessonRevision(
                    public_id=payload.request_id,
                    lesson_id=row.id,
                    version=1,
                    saved_by_user_id=user.id,
                    content=content,
                    request_payload=original,
                )
            )
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            existing = self.db.scalar(
                select(CampLesson).where(CampLesson.public_id == payload.request_id)
            )
            if (
                existing
                and existing.class_id == klass.id
                and existing.created_by_user_id == user.id
                and existing.creation_payload == original
            ):
                return self._read(existing)
            raise HTTPException(
                409, "Lesson request conflicts with an existing record."
            )
        return self._read(row)

    def update(self, user, class_id, lesson_id, payload, *, web_matches=None):
        row = self._lesson(user, class_id, lesson_id, lock=True)
        original = payload.model_dump(mode="json")
        for item in original["items"]:
            if item["match_type"] is None:
                item.pop("match_type")
        previous = self.db.scalar(
            select(CampLessonRevision).where(
                CampLessonRevision.public_id == payload.request_id
            )
        )
        if previous:
            if (
                previous.lesson_id != row.id
                or previous.saved_by_user_id != user.id
                or previous.request_payload != original
            ):
                raise HTTPException(409, "Save request ID already used.")
            return self._read(row)
        if row.version != payload.expected_version:
            raise HTTPException(
                409,
                "This lesson changed. Reload the latest saved version before editing.",
            )
        if {str(p.student_public_id) for p in payload.participants} != {
            p["student_public_id"] for p in row.roster
        }:
            raise HTTPException(
                422,
                "Keep the original lesson roster. Record absence instead of removing a player.",
            )
        content = payload.model_dump(
            mode="json", include=set(LessonContent.model_fields)
        )
        content["items"] = resolve_lesson_items(
            content["items"], row.content["items"], web_matches, db=self.db,
        )
        row.content = content
        row.held_on = payload.held_on
        row.version += 1
        self.db.add(
            CampLessonRevision(
                public_id=payload.request_id,
                lesson_id=row.id,
                version=row.version,
                saved_by_user_id=user.id,
                content=content,
                request_payload=original,
            )
        )
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                409,
                "Save request conflicts with an existing record. Reload the lesson.",
            )
        return self._read(row)

    def get(self, user, class_id, lesson_id):
        return self._read(self._lesson(user, class_id, lesson_id))

    def list(self, user, class_id, limit=20, offset=0):
        klass = self._class(user, class_id)
        rows = self.db.scalars(
            select(CampLesson)
            .where(CampLesson.class_id == klass.id)
            .order_by(
                CampLesson.held_on.desc(),
                CampLesson.created_at.desc(),
                CampLesson.id.desc(),
            )
            .offset(offset)
            .limit(limit + 1)
        ).all()
        return LessonsRead(
            items=[
                LessonSummary(
                    public_id=r.public_id,
                    title=r.content["title"],
                    held_on=r.held_on,
                    version=r.version,
                    unconfirmed_count=sum(
                        p["status"] == "unconfirmed" for p in r.content["participants"]
                    ),
                    missing_minutes_count=sum(
                        i["actual_minutes"] is None for i in r.content["items"]
                    ),
                )
                for r in rows[:limit]
            ],
            has_more=len(rows) > limit,
        )

    def history(self, user, class_id, lesson_id, limit=20, offset=0):
        row = self._lesson(user, class_id, lesson_id)
        records = self.db.scalars(
            select(CampLessonRevision)
            .where(CampLessonRevision.lesson_id == row.id)
            .order_by(CampLessonRevision.version.desc())
            .offset(offset)
            .limit(limit + 1)
        ).all()
        return LessonHistory(
            items=[
                LessonHistoryEntry(version=r.version, saved_at=r.created_at)
                for r in records[:limit]
            ],
            has_more=len(records) > limit,
        )

    def revision(self, user, class_id, lesson_id, version):
        row = self._lesson(user, class_id, lesson_id)
        saved = self.db.scalar(
            select(CampLessonRevision).where(
                CampLessonRevision.lesson_id == row.id,
                CampLessonRevision.version == version,
            )
        )
        if not saved:
            raise HTTPException(404, "Saved version not found.")
        return self._read(row, saved.content, saved.version, saved.created_at)
