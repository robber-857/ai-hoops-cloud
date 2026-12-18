"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useAppLanguage, useLanguagePreference } from "@/components/account/LanguagePreferenceProvider";
import { mountLanding, type LandingController } from "./controller.js";

export function LandingLanguage() {
  const { language, saveLanguage, loading, error, reload } = useLanguagePreference();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function changeLanguage() {
    if (busy || loading) return;
    setBusy(true);
    try {
      await saveLanguage(language === "en" ? "zh-CN" : "en");
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="language"
        disabled={busy || loading || Boolean(error)}
        onClick={changeLanguage}
        aria-label="Switch language · 切换语言"
      >
        <svg viewBox="0 0 22 22" aria-hidden="true">
          <circle cx="11" cy="11" r="9" />
          <ellipse cx="11" cy="11" rx="3.8" ry="9" />
          <path d="M2 11h18" />
        </svg>
        <span>{language === "en" ? "EN" : "中"}</span>
      </button>
      {(failed || error) && (
        <button
          className="language-error"
          onClick={error ? reload : changeLanguage}
          disabled={busy || loading}
        >
          {language === "en" ? "Retry" : "重试"}
        </button>
      )}
    </>
  );
}
export function LandingExperience({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const experience = useRef<LandingController | null>(null);
  const language = useAppLanguage();
  // Keep the camera, current drill and replay position across account updates.
  useEffect(() => {
    if (!root.current) return;
    const instance = mountLanding(root.current);
    experience.current = instance;
    return () => {
      instance.dispose();
      experience.current = null;
    };
  }, []);
  useEffect(() => {
    experience.current?.update(language);
  }, [language]);

  return (
    <div ref={root} className="apex-focus" data-landing-version="in-focus-v3">
      {children}
    </div>
  );
}
