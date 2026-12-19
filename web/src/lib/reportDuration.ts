import { formatPlanDuration } from "@/lib/planDuration";

/** Reports store decimal minutes, including sums of rounded seconds. */
export function reportDuration(value: string, isChinese: boolean) {
  const seconds = Number(value) * 60;
  if (!Number.isFinite(seconds) || seconds < 0) return { whole: null, label: "—", short: "—" };
  const rounded = Math.round(seconds);
  const whole = rounded % 60 === 0 && (rounded > 0 || seconds === 0) ? rounded / 60 : null;
  if (whole === null) {
    const label = formatPlanDuration(seconds, isChinese);
    return { whole, label, short: label };
  }
  const label = whole + " " + (isChinese ? "分钟" : whole === 1 ? "minute" : "minutes");
  return { whole, label, short: isChinese ? label : whole + " min" };
}
