"use client";

import { usePoseCopy } from "@/components/Pose2D/poseCopy";
import { LockKeyhole, TriangleAlert } from "lucide-react";

import type { TrainingTemplateCatalogItem } from "@/lib/trainingTemplateCatalog";
import TrainingCoverShelf from "./TrainingCoverShelf";

type Props = {
  items: TrainingTemplateCatalogItem[];
  selectedCode: string | null;
  locked?: boolean;
  selectionDisabled?: boolean;
  loading?: boolean;
  error?: string | null;
  uploadBlockedReason: string | null;
  onSelect: (templateCode: string) => void;
};

export default function MovementTemplatePicker({
  items,
  selectedCode,
  locked = false,
  selectionDisabled = false,
  loading = false,
  error,
  uploadBlockedReason,
  onSelect,
}: Props) {
  const { t } = usePoseCopy();
  return (
    <section aria-labelledby="movement-template-heading" className="py-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="movement-template-heading"
            className="text-xl font-semibold text-[var(--ui-text)] sm:text-2xl"
          >{t("Choose your movement")}</h2>
        </div>
        {locked ? (
          <div className="inline-flex min-h-10 items-center gap-2 self-start rounded-lg border border-[var(--ui-border)] bg-[var(--ui-subtle)] px-3 py-2 text-sm text-[var(--ui-muted)] sm:self-auto">
            <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />{t("Coach task locked")}</div>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="mt-4 flex items-start gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-subtle)] px-4 py-3 text-sm leading-6 text-[var(--ui-danger)]">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t(error)}</span>
        </div>
      ) : null}

      {loading ? (
        <div role="status" className="grid min-h-88 place-items-center text-sm text-[var(--ui-muted)]">
          {t("Checking which movements are available…")}
        </div>
      ) : !error && items.length > 0 ? (
        <TrainingCoverShelf
          key={items[0].template.mode}
          items={items}
          selectedCode={selectedCode}
          locked={locked}
          selectionDisabled={selectionDisabled}
          uploadBlockedReason={uploadBlockedReason}
          onSelect={onSelect}
        />
      ) : null}
    </section>
  );
}
