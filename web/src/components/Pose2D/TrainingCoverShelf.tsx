"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionStyle, type MotionValue } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, Camera, MoveHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { TrainingTemplateCatalogItem } from "@/lib/trainingTemplateCatalog";
import { getMovementPresentation } from "./movementExamples";
import { usePoseCopy } from "./poseCopy";
import styles from "./TrainingCoverShelf.module.css";

// Tile positions are local to each sport's sheet and independent of catalog order.
const prints: Record<string, [number, string]> = {
  shoot_front_form_close: [0, "#55ddc5"],
  shoot_side_form_close: [1, "#ff923d"],
  dribble_front_narrow_crossover: [0, "#ffca30"],
  dribble_front_onehand_oneside_height: [1, "#7ec8ee"],
  dribble_front_onehand_v: [2, "#fa97a8"],
  dribble_side_narrow_crossover: [3, "#ceb0dd"],
  dribble_side_onehand_oneside: [4, "#dbe72e"],
  high_knees_in_place_side: [0, "#dbe72e"],
  pushup_hold_high_plank: [1, "#7ec8ee"],
  wall_sit_half_hold: [2, "#fb6c45"],
  wall_sit_quarter_hold: [3, "#ceb0dd"],
  deep_squat_reps_side: [4, "#ffc730"],
  jumping_jack_reps_front: [5, "#52b9a9"],
  lunge_same_side_reps_side: [6, "#fa97a8"],
  pushup_reps_side: [7, "#679eeb"],
  single_leg_stand_front: [8, "#f9deb5"],
  jump_rope_basic_front: [9, "#ff9a38"],
};

type Props = {
  items: TrainingTemplateCatalogItem[];
  selectedCode: string | null;
  locked: boolean;
  selectionDisabled: boolean;
  uploadBlockedReason: string | null;
  onSelect: (code: string) => void;
};

function wrap(n: number, count: number) {
  return ((n % count) + count) % count;
}

// Keep the turn continuous when crossing from the last movement to the first.
function distance(index: number, turn: number, count: number) {
  return wrap(index - turn + count / 2, count) - count / 2;
}

function Cover({ turn, slot, slots, index, code, title, active, duplicate, disabled, onClick }: {
  turn: MotionValue<number>;
  slot: number;
  slots: number;
  index: number;
  code: string;
  title: string;
  active: boolean;
  duplicate: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const [tile, paper] = prints[code] ?? [-1, "#d3ee7b"];
  const offset = useTransform(turn, value => distance(slot, value, slots));
  const transform = useTransform(offset, value => {
    const d = Math.abs(value);
    const side = Math.sign(value);
    // Spacing narrows with depth. The last part of the turn opens the case face-on.
    const scale = 1 / (1 + 0.16 * d);
    const x = 3.9 * Math.log(1 + 0.165 * d) + 0.31 * Math.sin(Math.min(d, 1) * Math.PI / 2);
    return `translate3d(${side * x * 100 - 50}%, ${(1 - scale) * 25 - 50}%, 0) scale(${scale})`;
  });
  const rotation = useTransform(offset, value => {
    const d = Math.abs(value);
    const angle = Math.min(1, d) * 60 + Math.min(4, d) * 2;
    // Keep the centered print on the pixel plane so its fine lines stay sharp.
    return `perspective(1000px) translateZ(calc(var(--depth) / -2)) rotateY(${-Math.sign(value) * angle}deg)`;
  });
  const zIndex = useTransform(offset, value => Math.round(100 - Math.abs(value) * 10));
  const opacity = useTransform(offset, value => Math.min(1, (slots / 2 - Math.abs(value)) * (slots === 5 ? 2 : 1.5)));
  const visibility = useTransform(opacity, value => value < 0.01 ? "hidden" : "visible");

  return (
    <motion.button
      type="button"
      aria-label={title}
      aria-hidden={duplicate || undefined}
      aria-pressed={active}
      disabled={disabled}
      tabIndex={-1}
      className={styles.case}
      style={{
        transform, zIndex, opacity, visibility,
        "--paper": paper,
        "--column": tile % 5,
        "--print-y": tile < 5 ? "0.6%" : "99.4%",
      } as MotionStyle}
      onClick={onClick}
    >
      <motion.span aria-hidden="true" className={styles.sleeve} style={{ transform: rotation }}>
        <span className={styles.front}>{tile < 0 ? title : null}</span>
        {["left", "right"].map(side => (
          <span key={side} className={styles.spine} data-side={side}>
            <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
            <span className={styles.label} data-long={title.length > 20}>{title}</span>
            <span className={styles.stripes} />
          </span>
        ))}
      </motion.span>
    </motion.button>
  );
}

type Gesture = {
  id: number;
  x: number;
  y: number;
  start: number;
  stride: number;
  horizontal: boolean;
};

export default function TrainingCoverShelf({
  items, selectedCode, locked, selectionDisabled, uploadBlockedReason, onSelect,
}: Props) {
  const { t, language } = usePoseCopy();
  const count = items.length;
  const selected = items.findIndex(item => item.template.templateId === selectedCode);
  const index = Math.max(0, selected);
  // Two templates need four physical positions so the other view is visible
  // on both sides. Only one instance of each is exposed to assistive technology.
  const paired = count === 2;
  const ring = paired ? [...items, ...items] : items;
  const [preferredSlot, setPreferredSlot] = useState(index);
  const center = paired && preferredSlot % count === index ? preferredSlot : index;
  const { template, availabilityMessage } = items[index];
  const { title } = getMovementPresentation(template, language);
  const turn = useMotionValue(index);
  const reduced = useReducedMotion();
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const canBrowse = !locked && !selectionDisabled && count > 1;
  const canUpload = selected >= 0 && !uploadBlockedReason && !selectionDisabled;
  const canActivate = canUpload || (!locked && !selectionDisabled && (selected < 0 || items[index].availability === "ready"));

  const settle = useCallback(() => {
    const target = turn.get() + distance(center, turn.get(), ring.length);
    if (reduced) turn.jump(target);
    else animate(turn, target, { type: "spring", stiffness: 340, damping: 34, velocity: 0, restDelta: 0.001 });
  }, [center, ring.length, reduced, turn]);

  // Includes selection changes from the preview menu, deep links and coach tasks.
  useEffect(() => {
    gesture.current = null;
    settle();
    return () => turn.stop();
  }, [settle, turn, canBrowse]);

  function select(next: number) {
    if (!canBrowse) return;
    if (paired) setPreferredSlot(wrap(next, ring.length));
    onSelect(items[wrap(next, count)].template.templateId);
  }

  function activate() {
    if (!canUpload) {
      // An old version link requires an explicit selection of the current version.
      if (!locked && !selectionDisabled) onSelect(template.templateId);
      return;
    }
    const upload = document.getElementById("movement-video-upload");
    if (!upload) return;
    upload.focus({ preventScroll: true });
    // On narrow screens the session notes can be a full screen above the drop area.
    const panel = upload.querySelector('input[type="file"]')?.closest("section");
    const target = panel && panel.getBoundingClientRect().top > upload.getBoundingClientRect().top ? panel : upload;
    target.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    // Touch taps are handled on pointerup. A compatibility mousedown can
    // otherwise pull focus back from the upload area after the scroll starts.
    if (event.pointerType === "touch") event.preventDefault();
    suppressClick.current = false;
    if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId);
    gesture.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY, start: turn.get(),
      stride: Math.min(184, Math.max(100, event.currentTarget.clientWidth * 0.28)),
      horizontal: false,
    };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    if (!drag.horizontal) {
      const dy = Math.abs(drag.y - event.clientY);
      if (Math.max(Math.abs(dx), dy) < 6) return;
      suppressClick.current = true;
      if (!canBrowse || dy > Math.abs(dx)) {
        gesture.current = null;
        return;
      }
      drag.horizontal = true;
      event.currentTarget.setPointerCapture(drag.id);
      turn.stop();
      drag.start = turn.get();
    }
    const travel = dx / drag.stride;
    // A long swipe should still change views when there are just two.
    turn.set(drag.start + (paired ? Math.max(-1, Math.min(1, travel)) : travel));
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.id !== event.pointerId) return;
    gesture.current = null;
    const cancelled = event.type !== "pointerup";
    if (!drag.horizontal) {
      // The browser can swallow the first synthetic click after a swipe.
      // Handle a stationary tap here and ignore its compatibility click.
      if (!cancelled && event.pointerType === "touch" && event.target instanceof Element) {
        const cover = event.target.closest<HTMLButtonElement>("button:enabled");
        if (cover) {
          suppressClick.current = true;
          cover.click();
        }
      }
      return;
    }
    const inertia = Math.max(-0.38, Math.min(0.38, turn.getVelocity() * 0.065));
    const next = cancelled ? index : Math.round(turn.get() + inertia);
    if (wrap(next, count) !== index) select(next);
    else settle();
  }

  if (locked && selected < 0) {
    return <p role="alert" className={styles.warning}>{t("This movement is unavailable in this app.")}</p>;
  }

  return (
    <div
      className={styles.shelf}
      onKeyDown={event => {
        if (!canBrowse || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        select(center + (event.key === "ArrowRight" ? 1 : -1));
      }}
    >
      <div className={styles.guide}>
        {canBrowse && <MoveHorizontal aria-hidden size={16} />}
        <span className={styles.mouse}>
          {canBrowse && t("Drag to browse")}{canBrowse && canUpload && " · "}{canUpload && t("Click the cover to upload")}
        </span>
        <span className={styles.touch}>
          {canBrowse && t("Swipe to browse")}{canBrowse && canUpload && " · "}{canUpload && t("Tap the cover to upload")}
        </span>
        <span className={styles.counter}>
          <strong>{String(index + 1).padStart(2, "0")}</strong> / {String(count).padStart(2, "0")}
        </span>
      </div>

      <div
        data-movement-stage=""
        data-mode={template.mode}
        className={styles.stage}
        data-browse={canBrowse}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={event => {
          // On touch, implicit capture moves from the pressed face to the stage.
          if (event.target === event.currentTarget) finish(event);
        }}
        onClickCapture={event => {
          if (suppressClick.current && event.detail !== 0) event.stopPropagation();
        }}
      >
        {ring.map(({ template: entry }, slot) => (
          <Cover
            key={slot}
            turn={turn}
            slot={slot}
            slots={ring.length}
            index={slot % count}
            code={entry.templateId}
            title={getMovementPresentation(entry, language).title}
            active={slot === center && selected >= 0}
            duplicate={paired && distance(slot, center, ring.length) < 0}
            disabled={slot === center ? !canActivate : !canBrowse}
            onClick={() => slot === center ? activate() : select(slot)}
          />
        ))}
      </div>

      <div className={styles.controls}>
        <button type="button" className={styles.arrow} disabled={!canBrowse} aria-label={t("Previous movement")} onClick={() => select(center - 1)}>
          <ArrowLeft aria-hidden />
        </button>
        <div className={styles.caption} aria-live="polite" aria-atomic="true">
          <button
            type="button"
            className={styles.title}
            disabled={!canActivate}
            aria-label={canUpload ? `${title}, ${t("Upload this movement")}` : title}
            onClick={activate}
          >
            <span key={template.templateId}>{title.replaceAll("-", "\u2011")}</span>
            {canUpload && <ArrowDown aria-hidden />}
          </button>
          <div className={styles.meta}>
            <Camera size={15} aria-hidden />{t(template.camera === "front" ? "Front view" : "Side view")}
            {canUpload && <span>· &nbsp;{t(availabilityMessage)}</span>}
          </div>
        </div>
        <button type="button" className={styles.arrow} disabled={!canBrowse} aria-label={t("Next movement")} onClick={() => select(center + 1)}>
          <ArrowRight aria-hidden />
        </button>
      </div>
      {uploadBlockedReason && <p role="status" className={styles.warning}>{t(uploadBlockedReason)}</p>}
    </div>
  );
}
