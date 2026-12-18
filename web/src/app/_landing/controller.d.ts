import type { AppLanguage } from "@/lib/language";

export interface LandingController {
  update(language: AppLanguage): void;
  dispose(): void;
}

export function mountLanding(root: HTMLElement): LandingController;
