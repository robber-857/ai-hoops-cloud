import unittest
from decimal import Decimal

from app.services.activity_catalog import (
    ACTIVITIES,
    CONFIG,
    is_exercise_candidate,
    match_activity,
    normalize_name,
)
from app.services.exercise_energy_service import calculate_item, calculate_lesson


def profile(age):
    return dict(
        weight_kg="40", measured_on="2026-11-01",
        date_of_birth=f"{2026 - age}-06-01", sex="female",
    )


class ActivityCatalogTests(unittest.TestCase):
    def test_reported_drills_and_prescriptions(self):
        for code, labels in {
            "squat_jumps": ["Squat-Jump", "Jump Squats", "深蹲跳", "Squat Jump / 深蹲跳"],
            "burpees": [
                "burpee", "ＢＵＲＰＥＥＳ", "60 sec AMRAP: Burpee", "Burpees 3 × 60s",
                "波比跳（Burpee）", "波比跳 60 秒内尽可能多做", "60秒/组 波比跳", "Burpee × 10",
            ],
            "box_jumps": ["Jumping-Box", "Box_jump", "box jumps 3 x 15", "跳箱", "跳箱练习"],
            "bodyweight_squats": ["bodyweight squat", "深蹲", "Squats"],
            "weighted_squats": ["Barbell squats", "负重深蹲"],
            "basketball_defense": ["Defensive slides", "防守滑步"],
            "shooting_drills": ["Free throws", "三分投篮"],
            "dribbling": ["Between-the-legs dribble", "胯下运球"],
            "sprints": ["30m sprint", "冲刺跑"],
        }.items():
            for label in labels:
                with self.subTest(label=label):
                    self.assertEqual(match_activity(label), code)

        # Only the actual participation time goes into the estimate.
        energy = calculate_lesson([
            {"name": label, "minutes": "1"}
            for label in ["Squat-Jump", "burpee 3 x 60s", "Jumping-Box"]
        ], profile(12), "2026-12-18")
        self.assertEqual(energy["status"], "complete")
        self.assertEqual(energy["total_kcal"], 14)
        self.assertEqual([i["source"]["activity_code"] for i in energy["items"]], ["02057", "02020", "02057"])
        for item in energy["items"]:
            self.assertEqual(item["method"], "generic_met_approximation")
            self.assertEqual(item["mapping_basis"], "similar_activity")
            self.assertEqual(item["inputs"]["intensity_factor"], "1.0")

    def test_alias_and_template_round_trips(self):
        keys, templates = set(), set()
        for code, activity in ACTIVITIES.items():
            for label in [code, activity["name"], activity["name_en"], *activity.get("aliases", [])]:
                self.assertEqual(match_activity(label), code, label)
                keys.add(normalize_name(label))
            for template in activity.get("templates", []):
                self.assertEqual(match_activity("Custom station", template), code)
                self.assertEqual(match_activity(template), code)
                templates.add(template)
        self.assertGreaterEqual(len(ACTIVITIES), 150)
        self.assertGreaterEqual(len(keys), 1700)
        self.assertGreaterEqual(len(templates), 17)
        self.assertEqual(match_activity("Burpee", "deep_squat_reps_side"), "burpees")
        self.assertEqual(match_activity("Station A", "pushup_hold_high_plank"), "plank")
        self.assertIsNone(match_activity("Station B", "unknown_template"))

    def test_no_implicit_substring_or_compound_match(self):
        for label in ["Coach's special", "ball", "training", "jump", "unknown squat variation", "波比跳和跳箱"]:
            self.assertIsNone(match_activity(label), label)
        for label in [
            "", "60 sec", "休息", "听教练讲解", "休息30秒", "不做俯卧撑", "Water break",
            "No burpees", "Burpee demo", "squat / jump", "plank + squats", "俯卧撑 (burpees)",
        ]:
            self.assertIsNone(match_activity(label, "pushup_reps_side"), label)
        for label in [" ", "123", "休息", "喝水", "Burpees and box jumps", "Video review", "弓步蹲、俯卧撑"]:
            self.assertFalse(is_exercise_candidate(label), label)

    def test_reference_tables_and_age_selection(self):
        for code, row in CONFIG["generic_references"].items():
            self.assertRegex(code, r"^\d{5}$")
            self.assertRegex(row["url"], r"^https://pacompendium\.com/[a-z-]+/$")
            self.assertGreater(Decimal(row["base_met"]), 0)
        for code, row in CONFIG["youth_references"].items():
            self.assertRegex(code, r"^\d{5}X$")
            self.assertEqual(len(row["mety"]), 4)
            self.assertTrue(all(v is None or Decimal(v) > 0 for v in row["mety"]))
        for code, activity in ACTIVITIES.items():
            self.assertIn(activity["default_intensity"], activity["intensities"])
            for intensity in activity["intensities"]:
                youth = activity["youth"].get(intensity, activity["youth"].get("*"))
                for group, age in enumerate([7, 11, 14, 17, 5]):
                    result = calculate_item(code, intensity, "1.5", profile(age), "2026-12-18")
                    self.assertEqual(result["status"], "estimated", (code, intensity, age))
                    if age >= 6 and youth and youth["mety"][group]:
                        self.assertEqual(result["inputs"]["met_value"], youth["mety"][group])
                        self.assertIsNone(result["inputs"]["intensity_factor"])
                    else:
                        self.assertEqual(result["inputs"]["met_value"], activity["generic"]["base_met"])
                        self.assertEqual(result["method"], "generic_met_approximation")
        self.assertEqual(ACTIVITIES["bench_press"]["youth"]["*"]["mety"], ["2.0", "2.0", "1.9", "1.8"])
        self.assertIsNone(ACTIVITIES["cycling"]["youth"]["high"]["mety"][0])
