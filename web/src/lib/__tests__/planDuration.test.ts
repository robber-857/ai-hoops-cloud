import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanDetails } from "@/components/plans/PlanDetails";
import { PlanWorkload } from "@/components/plans/PlanWorkload";
import { draftTime, durationLabels, formatPlanDuration, planTime } from "@/lib/planDuration";
import type { CampPlan, PlanItem } from "@/services/campPlans";

const burpees: PlanItem = {
  name: "Burpees",
  sets: 3,
  reps: null,
  instructions: "As many as possible in each set.",
  template_code: null,
  seconds_per_set: 60,
  duration_minutes: 3,
};
const plan: CampPlan = {
  public_id: "p", class_public_id: "c", class_name: "Class", title: "Intervals",
  planned_on: "2026-12-18", focus: "fitness", notes: null, status: "published",
  published_at: null, student_public_id: null, student_name: null, version: 1,
  supersedes_public_id: null, items: [burpees],
};

describe("training plan timing", () => {
  it("accepts 60 seconds with no repetitions and counts only active sets", () => {
    const time = { minutes: null, seconds: 60 };
    expect(planTime(time, 3)).toEqual({ seconds_per_set: 60, duration_minutes: 3 });
    expect(planTime(time, null)).toEqual({ seconds_per_set: 60, duration_minutes: 1 });
    const html = renderToStaticMarkup(createElement(PlanWorkload, {
      item: { sets: 3, reps: null, time }, update: () => {}, field: "",
    }));
    expect(html).toContain("Leave blank for timed exercises");
    expect(html).toContain("Time per set");
    expect(html).toContain("Minutes");
    expect(html).toContain("Seconds");
    expect(html).toContain("3 min total active time");
    expect(html).not.toContain("required");
  });

  it("supports mixed units, changes to set counts and editing a saved duration", () => {
    const time = { minutes: 1, seconds: 15 };
    const stored = planTime(time, 2);
    expect(stored).toEqual({ seconds_per_set: 75, duration_minutes: 2.5 });
    expect(draftTime(stored)).toEqual(time);
    expect(planTime(draftTime(stored), 4)).toEqual({ seconds_per_set: 75, duration_minutes: 5 });
    expect(planTime({ minutes: null, seconds: 20 }, 3).duration_minutes).toBe(1);
    expect(planTime(draftTime(), 3)).toEqual({ seconds_per_set: null, duration_minutes: null });
    expect(formatPlanDuration(90, true)).toBe("1 分 30 秒");
    expect(formatPlanDuration(30, false)).toBe("30 sec");
  });

  it("keeps older total minutes intact when editing or revising multi-set plans", () => {
    for (const duration_minutes of [12, 1.25, 0.0001, 0.123456789]) {
      const time = draftTime({ duration_minutes });
      expect(planTime(time, 5)).toEqual({ duration_minutes, seconds_per_set: null });
    }
    expect(durationLabels({ duration_minutes: 1.5, sets: 5 }, false)).toEqual(["1 min 30 sec total"]);
  });

  it("shows the timed prescription and total without prescribing repetitions", () => {
    const html = renderToStaticMarkup(createElement(PlanDetails, { plan }));
    expect(html).toContain("3 sets");
    expect(html).toContain("1 min per set");
    expect(html).toContain("3 min total");
    expect(html).toContain(burpees.instructions);
    expect(html).not.toContain("reps");
    expect(durationLabels(burpees, true)).toEqual(["每组 1 分", "共 3 分"]);
  });

  it("supports a repetition target without treating reps as time", () => {
    const item = { ...burpees, ...planTime(draftTime(), 3), reps: 10, instructions: null };
    const html = renderToStaticMarkup(createElement(PlanDetails, { plan: { ...plan, items: [item] } }));
    expect(html).toContain("10 reps per set");
    expect(html).not.toContain("min total");
  });
});
