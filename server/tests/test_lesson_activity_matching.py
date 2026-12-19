import json
import os
import unittest
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from hashlib import sha256
from threading import Barrier
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.main import create_app
from app.models.camp_class import CampClass
from app.models.class_member import ClassMember
from app.models.exercise_activity_alias import ExerciseActivityAlias
from app.models.player_profile_revision import PlayerProfileRevision
from app.models.user import User
from app.schemas.camp_lesson import LessonRead
from app.schemas.camp_plan import PlanItem
from app.services import activity_web_lookup, lesson_activity_lookup
from app.services.activity_catalog import normalize_name
from app.services.camp_lesson_service import resolve_lesson_items
from app.services.class_report_service import ClassReportService, _total_minutes
from app.services.exercise_energy_service import calculate_lesson
from app.services.shared_activity_catalog import shared_matches
import test_activity_web_lookup as provider
import test_class_reports as fixtures


_MATCH = "/api/v1/coach/exercise-activities/match"


def unfamiliar_name():
    # A prior test run may have populated the shared catalog. Keep the suffix
    # alphabetic so that it passes the provider's non-identifying label filter.
    suffix = uuid4().hex[:10].translate(str.maketrans("0123456789", "ghijklmnop"))
    return f"Spider crawl push press {suffix}"


class MatchingTests(unittest.TestCase):
    def test_timed_reps_and_legacy_plans(self):
        timer = PlanItem(name="波比跳", sets=3, seconds_per_set=60)
        self.assertIsNone(timer.reps)
        self.assertEqual(timer.duration_minutes, 3)
        self.assertEqual(PlanItem(name="Plank", seconds_per_set=20).duration_minutes, 20 / 60)
        self.assertIsNone(PlanItem(name="Plank", sets=2, reps=10).duration_minutes)
        self.assertEqual(PlanItem(name="Plank", sets=3, duration_minutes=1).duration_minutes, 1)
        for extra in [dict(seconds_per_set=value) for value in (0, -1, True, 1.5, 43201)] + [
            dict(seconds_per_set=30, duration_minutes=2)
        ]:
            with self.assertRaises(ValidationError):
                PlanItem(name="Plank", sets=2, **extra)

    def test_manual_override_renamed_auto_match_and_opt_out(self):
        saved = dict(item_id="x", name="Squat-Jump", activity_code="squat_jumps",
                     intensity="high", match_type="local", minutes="1")
        changed = dict(saved, name="burpee")
        auto, = resolve_lesson_items([changed], [saved])
        self.assertEqual((auto["activity_code"], auto["intensity"]), ("burpees", "moderate"))
        manual, = resolve_lesson_items([dict(changed, match_type="manual")], [saved])
        self.assertEqual((manual["activity_code"], manual["intensity"]), ("squat_jumps", "high"))
        off, = resolve_lesson_items([dict(changed, match_type="off")], [saved])
        self.assertIsNone(off["activity_code"])
        self.assertIn("turned off", calculate_lesson([off], None, None)["items"][0]["reason"])
        spoof, = resolve_lesson_items([dict(changed, match_type="web")], [])
        self.assertEqual(spoof["match_type"], "manual")

    def test_round_only_after_recovering_whole_seconds(self):
        self.assertEqual(_total_minutes(["0.333333"] * 3), "1")
        self.assertEqual(_total_minutes(["0.016667"] * 3), "0.05")
        self.assertEqual(_total_minutes(["0.01", "0.02"]), "0.03")
        result = calculate_lesson([dict(name="burpee", minutes="0.333333")],
                                  dict(weight_kg=40, date_of_birth="2014-01-01",
                                       measured_on="2026-10-01"), "2026-10-06")
        self.assertEqual(result["items"][0]["inputs"]["active_seconds"], "20")
        self.assertEqual(Decimal(result["unrounded_subtotal_kcal"]), Decimal("1.75"))

    def test_legacy_missing_code_matches_but_unrecognized_motion_is_not_zero(self):
        items = [dict(name=name, minutes="1") for name in ("深蹲跳", "burpee", "Jumping-Box", "???")]
        result = calculate_lesson(items, dict(weight_kg=40, date_of_birth="2014-01-01",
                                  measured_on="2026-10-01"), "2026-10-06")
        self.assertEqual((result["status"], result["missing_items"]), ("partial", 1))
        self.assertIsNone(result["total_kcal"])
        self.assertIsNone(result["items"][-1]["gross_kcal"])
        self.assertTrue(all(i["mapping_basis"] == "similar_activity" for i in result["items"][:3]))
        self.assertTrue(all(i["source"]["url"].startswith("https://pacompendium.com/")
                            for i in result["items"][:3]))

    def test_hourly_budget_is_isolated_by_coach(self):
        with patch.dict(lesson_activity_lookup._requests, clear=True):
            self.assertTrue(all(lesson_activity_lookup._allow_request(9) for _ in range(40)))
            self.assertFalse(lesson_activity_lookup._allow_request(9))
            self.assertTrue(lesson_activity_lookup._allow_request(10))


@unittest.skipUnless(os.environ.get("PLAYER_PROFILE_TEST_DATABASE_URL"), "Dedicated PostgreSQL required")
class SessionMatchingTests(unittest.TestCase):
    setUpClass = classmethod(fixtures.ClassReportTests.setUpClass.__func__)
    tearDownClass = classmethod(fixtures.ClassReportTests.tearDownClass.__func__)
    setUp = fixtures.ClassReportTests.setUp
    tearDown = fixtures.ClassReportTests.tearDown
    user = fixtures.ClassReportTests.user
    make_plan = fixtures.ClassReportTests.make_plan
    create = fixtures.ClassReportTests.create
    publish = fixtures.ClassReportTests.publish
    update_payload = fixtures.ClassReportTests.update_payload

    def confirmed_data(self, row):
        data = self.update_payload(row)
        for person in data.participants:
            person.status = "present"
            for item, activity in zip(person.items, data.items):
                item.minutes = activity.actual_minutes
        return data

    def client(self, *, db=None, coach=None):
        app = create_app()
        app.dependency_overrides[get_db] = lambda: db if db is not None else self.db
        app.dependency_overrides[get_current_user] = lambda: coach if coach is not None else self.coach
        return self.enterContext(TestClient(app))

    def mock_search(self, **response_options):
        self.enterContext(patch.object(settings, "training_assistant_api_key", "fake-key"))
        self.enterContext(patch.object(settings, "activity_web_lookup_enabled", True))
        self.enterContext(patch.dict(activity_web_lookup._cache, clear=True))
        return self.enterContext(patch.object(
            activity_web_lookup, "urlopen", return_value=provider.encoded(provider.response(**response_options))
        ))

    def test_timers_from_plan_through_frozen_report(self):
        plan = self.make_plan(items=[
            dict(name="Squat-Jump", sets=2, seconds_per_set=10),
            dict(name="burpee", sets=3, seconds_per_set=60),
            dict(name="Jumping-Box", sets=2, reps=8, seconds_per_set=45),
        ])
        row = self.create(plan)
        self.assertEqual([i.actual_minutes for i in row.items], [Decimal("0.333333"), 3, Decimal("1.5")])
        self.assertEqual([i.activity_code for i in row.items], ["squat_jumps", "burpees", "box_jumps"])
        data = self.confirmed_data(row)
        for person in data.participants:
            if person.student_public_id == self.student.public_id:
                person.status = "partial"
                person.items[1].minutes = Decimal("1.5")
        self.db.add(PlayerProfileRevision(user_id=self.student.id, date_of_birth="2014-01-01",
            measured_on="2026-09-01", height_cm=150, weight_kg=40, sex="male"))
        self.db.commit()
        row = self.service.update(self.coach, self.klass.public_id, row.public_id, data)
        result = self.publish(row)
        own = next(report for report in result["reports"] if report["attendance"] == "partial")
        self.assertEqual(own["exercise_energy"]["status"], "complete")
        self.assertEqual(own["exercise_energy"]["items"][1]["inputs"]["minutes"], "1.5")
        self.assertEqual(own["exercise_energy"]["total_kcal"], 16)
        self.assertEqual(self.publish(row), result)

    def test_web_search_only_on_authorized_save_and_never_for_each_player_or_preview(self):
        name = unfamiliar_name()
        self.student.nickname = "TestPlayer"
        self.db.commit()
        row = self.create(self.make_plan(items=[
            dict(name=label, seconds_per_set=60)
            for label in (name, name, "TestPlayer crawl", "burpee")
        ]))
        client = self.client()
        path = f"/api/v1/coach/classes/{self.klass.public_id}/lessons/{row.public_id}"
        posted = self.confirmed_data(row).model_dump(mode="json")
        search = self.mock_search()
        hint = client.post(_MATCH, json={"name": name})
        self.assertIsNone(hint.json()["activity"])
        self.assertTrue(hint.json()["web_enabled"])
        self.assertEqual(client.put(path, json=dict(posted, expected_version=90)).status_code, 409)
        self.assertEqual(client.put(path.replace(str(row.public_id), str(uuid4())), json=posted).status_code, 404)
        search.assert_not_called()
        response = client.put(path, json=posted)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual([i["match_type"] for i in response.json()["items"]], ["web", "web", None, "local"])
        self.assertEqual(client.put(path, json=posted).json(), response.json())
        self.db.add(PlayerProfileRevision(user_id=self.student.id, date_of_birth="2014-01-01",
            measured_on="2026-09-01", height_cm=150, weight_kg=40, sex="male"))
        self.db.commit()
        activity_web_lookup._cache.clear()
        saved = self.service.get(self.coach, self.klass.public_id, row.public_id)
        receipt = self.publish(saved)
        report = ClassReportService(self.db).mine(self.student)["items"][0]
        estimate = report["exercise_energy"]["items"][0]
        self.assertEqual(estimate["lookup_url"], "https://pacompendium.com/conditioning-exercise/")
        self.assertEqual(estimate["method"], "youth_analogy")
        self.assertEqual(estimate["match_type"], "web")
        self.assertEqual(self.publish(saved), receipt)
        search.assert_called_once()

    def test_verified_match_is_shared_across_coaches_after_cache_clear(self):
        name = unfamiliar_name()
        search = self.mock_search()
        row = self.create(self.make_plan(items=[dict(name=name, seconds_per_set=30)]))
        path = f"/api/v1/coach/classes/{self.klass.public_id}/lessons/{row.public_id}"
        saved = self.client().put(path, json=self.confirmed_data(row).model_dump(mode="json"))
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertEqual(saved.json()["items"][0]["match_type"], "web")
        search.assert_called_once()
        activity_web_lookup._cache.clear()

        # Another session, another class, and a coach with no access to the original.
        db = self.enterContext(Session(self.engine))
        coach = db.get(User, self.outsider.id)
        klass = CampClass(camp_id=self.klass.camp_id, name="Another class", code=uuid4().hex)
        db.add(klass)
        db.flush()
        db.add_all([
            ClassMember(class_id=klass.id, user_id=coach.id, member_role="coach"),
            ClassMember(class_id=klass.id, user_id=self.peer.id, member_role="student"),
        ])
        db.commit()
        other = self.client(db=db, coach=coach)
        self.assertEqual(other.get(path).status_code, 404)
        base = f"/api/v1/coach/classes/{klass.public_id}"
        variant = name.upper().replace(" ", "-")
        with patch.object(settings, "training_assistant_api_key", None):
            hint = other.post(_MATCH, json={"name": variant})
            self.assertEqual(hint.status_code, 200, hint.text)
            self.assertFalse(hint.json()["web_enabled"])
            self.assertEqual(hint.json()["activity"]["code"], "pushups")
            self.assertEqual(hint.json()["match_type"], "web")
            self.assertNotIn(name, hint.text)
            self.assertNotIn(str(row.public_id), hint.text)
            plan = other.post(f"{base}/plans", json=dict(
                request_id=str(uuid4()), title="Second coach", planned_on="2026-10-06",
                items=[dict(name=variant, seconds_per_set=30) for _ in range(3)],
            ))
            self.assertEqual(plan.status_code, 201, plan.text)
            plan_id = plan.json()["public_id"]
            published = other.post(f"{base}/plans/{plan_id}/publish",
                                   json={"expected_version": plan.json()["version"]})
            self.assertEqual(published.status_code, 200, published.text)
            created = other.post(f"{base}/lessons", json=dict(
                request_id=str(uuid4()), plan_public_id=plan_id, held_on="2026-10-06",
            ))
            self.assertEqual(created.status_code, 201, created.text)
            lesson = LessonRead.model_validate(created.json())
            for item in lesson.items:
                self.assertEqual((item.activity_code, item.match_type), ("pushups", "web"))

        # With the provider enabled again, saving an unmatched item must also hit
        # the shared catalog. Explicit choices are scoped to individual items.
        data = self.confirmed_data(lesson).model_dump(mode="json")
        data["items"][0].update(activity_code=None, intensity=None, match_type=None)
        data["items"][1].update(activity_code="burpees", match_type="manual")
        data["items"][2].update(activity_code=None, intensity=None, match_type="off")
        updated = other.put(f"{base}/lessons/{lesson.public_id}", json=data)
        self.assertEqual(updated.status_code, 200, updated.text)
        self.assertEqual([(i["activity_code"], i["match_type"]) for i in updated.json()["items"]],
                         [("pushups", "web"), ("burpees", "manual"), (None, "off")])
        self.assertEqual(other.post(_MATCH, json={"name": name}).json()["activity"]["code"], "pushups")
        search.assert_called_once()

    def test_unverified_private_and_client_supplied_matches_never_teach_the_catalog(self):
        search = self.mock_search(url="https://pacompendium.com/sports/")
        self.student.nickname = "TestPlayer"
        self.db.commit()
        names = [unfamiliar_name(), "TestPlayer crawl", unfamiliar_name(), unfamiliar_name()]
        row = self.create(self.make_plan(items=[dict(name=n, seconds_per_set=30) for n in names]))
        data = self.confirmed_data(row).model_dump(mode="json")
        data["items"][2].update(activity_code="pushups", intensity="moderate", match_type="web")
        data["items"][3].update(match_type="off")
        path = f"/api/v1/coach/classes/{self.klass.public_id}/lessons/{row.public_id}"
        result = self.client().put(path, json=data)
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual([i["match_type"] for i in result.json()["items"]], [None, None, "manual", "off"])
        search.assert_called_once()
        self.assertEqual(json.loads(json.loads(search.call_args.args[0].data)["input"]), {"exercise": names[0]})
        activity_web_lookup._cache.clear()
        other = self.client(coach=self.outsider)
        for name in names:
            self.assertIsNone(other.post(_MATCH, json={"name": name}).json()["activity"])
        search.assert_called_once()

    def test_release_examples_and_changed_reference(self):
        names = ["Two handed kettlebell swings", "Dumbbell Turkish get-up"]
        self.assertEqual(shared_matches(self.db, names), {
            normalize_name(names[0]): "kettlebell_swings", normalize_name(names[1]): "dumbbells",
        })
        name = unfamiliar_name()
        key = normalize_name(name)
        digest = sha256(key.encode()).hexdigest()
        self.db.add(ExerciseActivityAlias(name_hash=digest, activity_code="pushups",
            reference_code="99999", reference_url=provider._URL))
        self.db.flush()
        self.assertEqual(shared_matches(self.db, [name]), {})
        self.assertEqual(shared_matches(self.db, [name], {key: "pushups"}), {key: "pushups"})
        self.assertEqual(self.db.get(ExerciseActivityAlias, digest).reference_code, "02022")
        self.db.rollback()
        self.assertEqual(shared_matches(self.db, [name]), {})

    def test_concurrent_writers_converge_on_one_verified_alias(self):
        name = unfamiliar_name()
        key = normalize_name(name)
        ready = Barrier(2)

        def store(code):
            with Session(self.engine) as db:
                ready.wait(timeout=5)
                matches = shared_matches(db, [name], {key: code})
                db.commit()
                return matches

        with ThreadPoolExecutor(max_workers=2) as pool:
            first, second = pool.map(store, ["pushups", "burpees"])
        self.assertIn(first[key], ("pushups", "burpees"))
        self.assertEqual(first, second)
        self.assertEqual(shared_matches(self.db, [name]), first)
