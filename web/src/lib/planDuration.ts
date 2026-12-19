import type { PlanItem } from "@/services/campPlans";

export function formatPlanDuration(seconds: number, isChinese: boolean): string {
  const rounded = Math.round(seconds);
  if (seconds > 0 && !rounded) return isChinese ? "不到 1 秒" : "<1 sec";
  const minutes = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return [
    minutes > 0 && `${minutes} ${isChinese ? "分" : "min"}`,
    (rest > 0 || !minutes) && `${rest} ${isChinese ? "秒" : "sec"}`,
  ].filter(Boolean).join(" ");
}

type PlanTime = Pick<PlanItem, "duration_minutes" | "seconds_per_set">;

// Keep the two inputs separate while typing, so 60 in the seconds box stays 60.
export type DraftTime = {
  minutes: number | null;
  seconds: number | null;
  previousTotal?: number;
};

export function draftTime(item?: PlanTime): DraftTime {
  const previousTotal = !item?.seconds_per_set && item?.duration_minutes;
  const seconds = previousTotal
    ? Math.max(1, Math.round(previousTotal * 60))
    : item?.seconds_per_set ?? 0;
  return {
    minutes: Math.floor(seconds / 60) || null,
    seconds: seconds % 60 || null,
    ...(previousTotal ? { previousTotal } : {}),
  };
}

export function planTime(time: DraftTime, sets: number | null): PlanTime {
  const seconds = (time.minutes ?? 0) * 60 + (time.seconds ?? 0);
  if (time.previousTotal !== undefined) {
    // Preserve the exact total of an older plan, even if it had sub-second precision.
    const original = Math.max(1, Math.round(time.previousTotal * 60));
    return {
      duration_minutes: seconds === original ? time.previousTotal : seconds / 60 || null,
      seconds_per_set: null,
    };
  }
  return {
    duration_minutes: (seconds * (sets ?? 1)) / 60 || null,
    seconds_per_set: seconds || null,
  };
}

export function durationLabels(item: PlanTime & Pick<PlanItem, "sets">, isChinese: boolean): string[] {
  const format = (seconds: number) => formatPlanDuration(seconds, isChinese);
  if (item.seconds_per_set) {
    const perSet = format(item.seconds_per_set);
    const sets = item.sets ?? 1;
    if (sets === 1) return [perSet];
    const total = format(item.seconds_per_set * sets);
    return isChinese ? [`每组 ${perSet}`, `共 ${total}`] : [`${perSet} per set`, `${total} total`];
  }
  if (!item.duration_minutes) return [];
  const total = format(item.duration_minutes * 60);
  return [isChinese ? `共 ${total}` : `${total} total`];
}
