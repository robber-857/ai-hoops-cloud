"use client";

import { useEffect, useState } from "react";
import { useAppLanguage } from "@/components/account/LanguagePreferenceProvider";
import { useInterfaceText } from "@/hooks/useInterfaceText";
import { campLessonService, type ActivityMatch } from "@/services/campLessons";

// This hint only looks up local standards. Saving a session is the boundary
// for web searches, so incomplete names and every keystroke stay local.
export function PlanEnergyHint({name, templateCode}: {name: string; templateCode: string | null}) {
  const label = name.trim();
  const [result, setResult] = useState<ActivityMatch>();
  useEffect(() => {
    setResult(undefined);
    if (!label) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const data = await campLessonService.matchActivity(label, templateCode, controller.signal);
        if (!controller.signal.aborted) setResult(data);
      } catch {
        // A hint must never block editing or saving a plan.
      }
    }, 450);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [label, templateCode]);
  return result ? <PlanEnergyMatch {...result} /> : null;
}

export function PlanEnergyMatch({ activity, match_type, web_enabled }: ActivityMatch) {
  const zh = useAppLanguage() === "zh-CN";
  const t = useInterfaceText();
  const intensity = activity?.default_intensity;
  // The plan endpoint only reads the catalog. "web" describes the original source.
  const label = match_type === "web"
    ? (zh ? "沿用已保存的近似匹配" : "Using a saved approximate match")
    : (zh ? "热量估算已匹配" : "Energy match");
  return <p role="status" className="mt-2 text-sm leading-5 text-white/70">
    {activity ? <>
      <span className="text-[#d8ff5d]">{label}</span>
      {" · "}{zh ? activity.name : activity.name_en ?? activity.name}
      {intensity && <>{" · "}{t(intensity[0].toUpperCase() + intensity.slice(1))}</>}
      {" · "}{zh ? "可在课次中调整" : "Adjust in the session"}
    </> : web_enabled
      ? (zh ? "保存课次时将联网查询该动作名称。请勿在名称中填写学员资料。" : "Saving the session will search for this exercise online. Keep player details out of the name.")
      : (zh ? "未匹配到标准，可在课次中手动选择。" : "No match yet. Select a standard in the session.")}
  </p>;
}
