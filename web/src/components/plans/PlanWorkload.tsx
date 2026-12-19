"use client";

import { useId } from "react";
import { useAppLanguage } from "@/components/account/LanguagePreferenceProvider";
import { useInterfaceText } from "@/hooks/useInterfaceText";
import { draftTime, formatPlanDuration, planTime, type DraftTime } from "@/lib/planDuration";
import type { PlanItem } from "@/services/campPlans";

type Workload = Pick<PlanItem, "sets" | "reps"> & { time: DraftTime };
const help = "mt-1.5 text-sm leading-5 text-white/65";

export function PlanWorkload({ item, update, field }: {
  item: Workload;
  update: (changes: Partial<Workload>) => void;
  field: string;
}) {
  const zh = useAppLanguage() === "zh-CN";
  const t = useInterfaceText();
  const id = useId();
  const { sets, reps, time } = item;
  const legacy = time.previousTotal !== undefined;
  const maxSeconds = Math.floor(86400 / (legacy ? 1 : Math.max(1, sets ?? 1)));
  const total = planTime(time, sets).duration_minutes;
  const formatted = total ? formatPlanDuration(total * 60, zh) : null;

  return (
    <div className="mt-4 grid min-w-0 grid-cols-2 gap-4 lg:grid-cols-[1fr_1.25fr_2fr]">
      <div>
        <label className="text-sm" htmlFor={`${id}-sets`}>{t("Sets")}</label>
        <input
          id={`${id}-sets`}
          aria-describedby={`${id}-sets-help`}
          type="number"
          inputMode="numeric"
          className={field}
          min={1}
          max={100}
          placeholder="1"
          value={sets ?? ""}
          onChange={(e) => update({ sets: e.target.value ? Number(e.target.value) : null })}
        />
        <p id={`${id}-sets-help`} className={help}>
          {zh ? "动作做几组，留空按 1 组算。" : "How many rounds to do. Leave blank for one."}
        </p>
      </div>
      <div>
        <label className="text-sm" htmlFor={`${id}-reps`}>{t("Repetitions")}</label>
        <input
          id={`${id}-reps`}
          aria-describedby={`${id}-reps-help`}
          type="number"
          inputMode="numeric"
          className={field}
          min={1}
          max={10000}
          placeholder={zh ? "选填" : "Optional"}
          value={reps ?? ""}
          onChange={(e) => update({ reps: e.target.value ? Number(e.target.value) : null })}
        />
        <p id={`${id}-reps-help`} className={help}>
          {zh ? "每组要做的次数。按时间训练时留空。" : "Reps per set. Leave blank for timed exercises."}
        </p>
      </div>
      <fieldset className="col-span-2 min-w-0 lg:col-span-1">
        <legend className="text-sm">
          {legacy ? (zh ? "总时长（原计划）" : "Time across all sets") : (zh ? "每组时长" : "Time per set")}
        </legend>
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {(["minutes", "seconds"] as const).map((unit) => (
            <label key={unit} className="relative min-w-0">
              <span className="sr-only">
                {unit === "minutes" ? (zh ? "分钟" : "Minutes") : (zh ? "秒" : "Seconds")}
              </span>
              <input
                type="number"
                inputMode="numeric"
                aria-describedby={`${id}-time-help`}
                className={`${field} pr-11 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
                min={0}
                max={unit === "minutes"
                  ? Math.floor(maxSeconds / 60)
                  : Math.max(0, maxSeconds - (time.minutes ?? 0) * 60)}
                placeholder="0"
                value={time[unit] ?? ""}
                onChange={(e) => update({
                  time: { ...time, [unit]: e.target.value ? Number(e.target.value) : null },
                })}
              />
              <span aria-hidden="true" className="pointer-events-none absolute right-3 top-[1.2rem] text-sm text-white/65">
                {unit === "minutes" ? (zh ? "分" : "min") : (zh ? "秒" : "sec")}
              </span>
            </label>
          ))}
        </div>
        <p id={`${id}-time-help`} className={help}>
          {legacy
            ? (zh ? "按原计划保留总时长，不再乘以组数。" : "This plan already includes all sets in its time.")
            : (zh ? "只填运动时间，不含休息。例如每组 60 秒内尽可能多做波比跳。" : "Exclude breaks. For example, do as many burpees as possible in 60 sec.")}
        </p>
        {legacy && (
          <button
            type="button"
            className="min-h-11 text-sm underline underline-offset-4"
            onClick={() => update({ time: draftTime() })}
          >
            {zh ? "清空总时长，改填每组时间" : "Clear total and enter time per set"}
          </button>
        )}
        <p aria-live="polite" className="mt-1.5 text-sm font-medium">
          {total && total > 1440 ? (
            <span className="text-amber-200">{zh ? "总时长不能超过 24 小时。" : "Total time cannot exceed 24 hours."}</span>
          ) : formatted ? (
            <span className="text-[#d8ff5d]">{zh ? `计划运动时长共 ${formatted}` : `${formatted} total active time`}</span>
          ) : (
            <span className="text-white/65">{zh ? "要估算热量，也可在记录课次时补填时长。" : "For a calorie estimate, you can also enter time during the session."}</span>
          )}
        </p>
      </fieldset>
    </div>
  );
}
