"""Check the real lesson lookup and energy estimate with one synthetic exercise."""

import argparse
from decimal import Decimal
import logging
from time import monotonic

from app.core.config import settings
from app.schemas.camp_plan import PlanItem
from app.services import activity_web_lookup, lesson_activity_lookup
from app.services.activity_catalog import match_activity, normalize_name
from app.services.camp_lesson_service import resolve_lesson_items
from app.services.exercise_energy_service import calculate_lesson


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="Allow one billable OpenAI request.")
    args = parser.parse_args()
    plan = PlanItem(name="Two handed kettlebell swings", sets=3, seconds_per_set=60)
    if match_activity(plan.name) or plan.duration_minutes != 3:
        raise SystemExit("Expected an unmapped exercise with three active minutes.")
    print(f"{plan.name} | local=miss | 3 x 60 s | 40 kg", flush=True)
    if not args.live:
        print("Dry run. Use --live to query OpenAI.")
        return
    if not settings.activity_web_lookup_enabled or not settings.training_assistant_api_key:
        raise SystemExit("Activity lookup is disabled or the assistant key is missing.")
    logging.basicConfig(level=logging.WARNING)
    activity_web_lookup.logger.setLevel(logging.DEBUG)
    started = monotonic()
    matches = lesson_activity_lookup._search({normalize_name(plan.name): plan.name}, "synthetic")
    print(f"Lookup took {monotonic() - started:.2f}s")
    items = resolve_lesson_items(
        [dict(item_id="example", name=plan.name, minutes=str(plan.duration_minutes))], [], matches,
    )
    if items[0].get("match_type") != "web":
        raise SystemExit("No verified web match.")
    profile = dict(date_of_birth="2014-01-01", sex="male", weight_kg=40, measured_on="2026-11-01")
    result = calculate_lesson(items, profile, "2026-12-01")
    estimate, = result["items"]
    if result["status"] != "complete":
        raise SystemExit("Energy estimate unavailable.")
    source = estimate["source"]
    print("web", items[0]["activity_code"], source["activity_code"], estimate["lookup_url"])
    print(estimate["method"], estimate["inputs"]["met_value"], "MET",
          estimate["inputs"]["active_seconds"], "s", estimate["unrounded_kcal"], "kcal",
          "rounded", result["total_kcal"], "kcal")
    if (source["activity_code"] != "02058" or Decimal(estimate["unrounded_kcal"]) != Decimal("20.58")
            or result["total_kcal"] != 21):
        raise SystemExit("Unexpected reference or energy for the test case.")
    print("PASS")


if __name__ == "__main__":
    main()
