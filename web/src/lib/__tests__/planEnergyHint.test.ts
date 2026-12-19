import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PlanEnergyMatch } from "@/components/plans/PlanEnergyHint";
import type { ActivityMatch, ExerciseActivity } from "@/services/campLessons";

const preference = vi.hoisted(() => ({ language: "en" }));
vi.mock("@/components/account/LanguagePreferenceProvider", () => ({
  useAppLanguage: () => preference.language,
}));

const activity: ExerciseActivity = {
  code: "dumbbells", name: "哑铃训练", name_en: "Dumbbell exercises",
  default_intensity: "moderate", intensities: ["low", "moderate", "high"],
};

function render(match: ActivityMatch) {
  return renderToStaticMarkup(createElement(PlanEnergyMatch, match));
}

describe("coach plan energy matches", () => {
  it.each([
    ["en", "Using a saved approximate match", "Dumbbell exercises", "Moderate"],
    ["zh-CN", "沿用已保存的近似匹配", "哑铃训练", "中等强度"],
  ])("identifies reused estimates even with web search disabled in %s", (language, label, name, intensity) => {
    preference.language = language;
    for (const web_enabled of [true, false]) {
      const html = render({ activity, match_type: "web", web_enabled });
      expect(html).toContain(label);
      expect(html).toContain(name);
      expect(html).toContain(intensity);
      expect(html).not.toMatch(/search for this exercise|将联网查询|No match yet|未匹配到标准/);
    }
  });

  it("keeps built-in matches, legacy responses and unknown activities distinct", () => {
    preference.language = "en";
    expect(render({ activity, match_type: "local", web_enabled: true })).toContain("Energy match");
    expect(render({ activity, web_enabled: false })).toContain("Energy match");
    expect(render({ activity: null, web_enabled: true })).toContain("search for this exercise");
    expect(render({ activity: null, web_enabled: false })).toContain("No match yet");
  });
});
