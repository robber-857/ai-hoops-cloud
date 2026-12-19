import os
import unittest
from decimal import Decimal
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.main import create_app
from app.models.player_profile_revision import PlayerProfileRevision
from app.schemas.camp_plan import PlanItem
from app.services import activity_web_lookup, lesson_activity_lookup
from app.services.camp_lesson_service import resolve_lesson_items
from app.services.class_report_service import ClassReportService, _total_minutes
from app.services.exercise_energy_service import calculate_lesson
import test_activity_web_lookup as provider
import test_class_reports as fixtures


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

    def client(self):
        app = create_app()
        app.dependency_overrides[get_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = lambda: self.coach
        return self.enterContext(TestClient(app))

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
        name = "Spider crawl push press"
        self.student.nickname = "TestPlayer"
        self.db.commit()
        row = self.create(self.make_plan(items=[
            dict(name=label, seconds_per_set=60)
            for label in (name, name, "TestPlayer crawl", "burpee")
        ]))
        client = self.client()
        path = f"/api/v1/coach/classes/{self.klass.public_id}/lessons/{row.public_id}"
        posted = self.confirmed_data(row).model_dump(mode="json")
        self.enterContext(patch.object(settings, "training_assistant_api_key", "fake-key"))
        self.enterContext(patch.object(settings, "activity_web_lookup_enabled", True))
        self.enterContext(patch.dict(activity_web_lookup._cache, clear=True))
        search = self.enterContext(patch.object(activity_web_lookup, "urlopen",
            return_value=provider.encoded(provider.response())))
        hint = client.post("/api/v1/coach/exercise-activities/match", json={"name": name})
        self.assertEqual(hint.json(), {"activity": None, "web_enabled": True})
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
