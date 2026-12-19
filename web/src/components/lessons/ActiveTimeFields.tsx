"use client";

import { useState } from "react";
import { useAppLanguage } from "@/components/account/LanguagePreferenceProvider";

// Keep a typed "60" in the seconds box until the next save. The API still
// accepts minutes, so round only after combining the two inputs.
export function ActiveTimeFields({value, max = 1440, onChange, minutesLabel, secondsLabel, field, required}: {
  value: string | null;
  max?: number;
  onChange: (value: string | null) => void;
  minutesLabel: string;
  secondsLabel: string;
  field: string;
  required?: boolean;
}) {
  const zh = useAppLanguage() === "zh-CN";
  const [draft, setDraft] = useState<{value: string | null; minutes: string; seconds: string}>();
  const total = Math.round(Number(value) * 60);
  const parts = draft?.value === value ? draft : {
    minutes: value === null ? "" : String(Math.floor(total / 60)),
    seconds: String(total % 60 || ""),
  };
  function edit(unit: "minutes" | "seconds", input: string) {
    const next = { ...parts, [unit]: input };
    const seconds = Number(next.minutes) * 60 + Number(next.seconds);
    const updated = next.minutes || next.seconds ? String(Number((seconds / 60).toFixed(6))) : null;
    setDraft({...next, value: updated});
    onChange(updated);
  }
  return <div className="grid min-w-0 grid-cols-2 gap-2">
    {(["minutes", "seconds"] as const).map(unit => (
      <label key={unit} className="relative block min-w-0">
        <input
          type="number" inputMode="numeric" min="0" step="1"
          required={required && unit === "minutes" && !parts.seconds}
          max={unit === "minutes" ? Math.floor(max) : Math.max(0, Math.round(max * 60) - Number(parts.minutes) * 60)}
          className={`${field} !pr-10`} placeholder="0"
          aria-label={unit === "minutes" ? minutesLabel : secondsLabel}
          value={parts[unit]} onChange={e => edit(unit, e.target.value)}
        />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-2 text-sm text-white/60">
          {unit === "minutes" ? (zh ? "分" : "min") : (zh ? "秒" : "sec")}
        </span>
      </label>
    ))}
  </div>;
}
