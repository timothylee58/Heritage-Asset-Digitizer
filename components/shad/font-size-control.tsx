"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Button as AriaButton } from "react-aria-components";
import { RiFontSize2 } from "@remixicon/react";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { useDirection } from "@/components/foundations/direction/direction";
import { cx } from "@/utils/cx";

export type FontScale = "sm" | "md" | "lg" | "xl";

export const FONT_SCALE_STORAGE_KEY = "shad:font-scale";
export const FONT_SCALE_CHANGE_EVENT = "shad:font-scale-change";

export interface FontScaleOption {
  id: FontScale;
  glyph: string;
  label: string;
  percentLabel: string;
  glyphTypeClass: string;
}

export const FONT_SCALE_OPTIONS: readonly FontScaleOption[] = [
  {
    id: "sm",
    glyph: "a",
    label: "Compact text (93%)",
    percentLabel: "93%",
    glyphTypeClass: "text-caption-2-semibold",
  },
  {
    id: "md",
    glyph: "A",
    label: "Standard text (100%)",
    percentLabel: "100%",
    glyphTypeClass: "text-caption-1-semibold",
  },
  {
    id: "lg",
    glyph: "A+",
    label: "Large text (110%)",
    percentLabel: "110%",
    glyphTypeClass: "text-body-2-semibold",
  },
  {
    id: "xl",
    glyph: "A++",
    label: "Archival XL text (119%)",
    percentLabel: "119%",
    glyphTypeClass: "text-body-semibold",
  },
] as const;

const VALID_SCALES = new Set<FontScale>(["sm", "md", "lg", "xl"]);

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function normalizeFontScale(value: string | null | undefined): FontScale {
  if (value && VALID_SCALES.has(value as FontScale)) {
    return value as FontScale;
  }
  return "md";
}

function readStoredFontScale(): FontScale {
  if (typeof window === "undefined") return "md";
  try {
    return normalizeFontScale(window.localStorage.getItem(FONT_SCALE_STORAGE_KEY));
  } catch {
    return "md";
  }
}

function currentDomFontScale(): FontScale {
  if (typeof document === "undefined") return "md";
  return normalizeFontScale(document.documentElement.dataset.fontScale);
}

export function applyFontScale(
  scale: FontScale,
  { persist = true }: { persist?: boolean } = {},
) {
  if (typeof document === "undefined") return;
  const next = normalizeFontScale(scale);
  document.documentElement.dataset.fontScale = next;
  if (persist) {
    try {
      window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, next);
    } catch {
      // Control continues working if storage is unavailable.
    }
  }
  window.dispatchEvent(new CustomEvent(FONT_SCALE_CHANGE_EVENT, { detail: next }));
}

export function stepFontScale(delta: -1 | 1): FontScale {
  const current = currentDomFontScale();
  const idx = FONT_SCALE_OPTIONS.findIndex((o) => o.id === current);
  const nextIdx = Math.max(
    0,
    Math.min(FONT_SCALE_OPTIONS.length - 1, (idx === -1 ? 1 : idx) + delta),
  );
  const next = FONT_SCALE_OPTIONS[nextIdx].id;
  applyFontScale(next);
  return next;
}

function subscribeFontScale(onStoreChange: () => void) {
  const onCustomChange = () => onStoreChange();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== FONT_SCALE_STORAGE_KEY) return;
    applyFontScale(normalizeFontScale(event.newValue), { persist: false });
  };
  window.addEventListener(FONT_SCALE_CHANGE_EVENT, onCustomChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(FONT_SCALE_CHANGE_EVENT, onCustomChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useFontScale(): FontScale {
  return useSyncExternalStore(
    subscribeFontScale,
    currentDomFontScale,
    () => "md",
  );
}

export interface FontSizeControlProps {
  className?: string;
}

type ThumbMetrics = { left: number; top: number; width: number; height: number };

/**
 * Accessible A/a font-size switcher riding BoardUI's rem-based typography ramp.
 * Supports 4 calibrated stops (a / A / A+ / A++) plus Alt+- / Alt+= / Alt+0 shortcuts.
 */
export function FontSizeControl({ className }: FontSizeControlProps) {
  const scale = useFontScale();
  const direction = useDirection();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [thumb, setThumb] = useState<ThumbMetrics | null>(null);

  useEffect(() => {
    applyFontScale(readStoredFontScale(), { persist: false });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        stepFontScale(-1);
      } else if (event.key === "=" || event.key === "+") {
        event.preventDefault();
        stepFontScale(1);
      } else if (event.key === "0") {
        event.preventDefault();
        applyFontScale("md");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const measure = () => {
      const activeBtn = el.querySelector<HTMLElement>(
        `[data-scale-id="${scale}"]`,
      );
      if (activeBtn) {
        setThumb({
          left: activeBtn.offsetLeft,
          top: activeBtn.offsetTop,
          width: activeBtn.offsetWidth,
          height: activeBtn.offsetHeight,
        });
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll("button").forEach((btn) => ro.observe(btn));
    return () => ro.disconnect();
  }, [scale, direction]);

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label="Text size (A/a)"
      className={cx(
        "relative inline-flex h-8 items-center gap-0.5 rounded-full border border-border-button-default bg-background-secondary-default p-0.5",
        className,
      )}
    >
      <span
        aria-hidden
        className="hidden items-center ps-2 pe-0.5 text-foreground-icon-tertiary lg:inline-flex"
      >
        <RiFontSize2 className="size-3.5" />
      </span>

      {thumb && (
        <span
          aria-hidden
          style={{
            transform: `translate(${thumb.left}px, ${thumb.top}px)`,
            width: thumb.width,
            height: thumb.height,
          }}
          className="pointer-events-none absolute top-0 left-0 rounded-full bg-background-primary-default shadow-xs transition-[transform,width,height] duration-200 ease-out"
        />
      )}

      {FONT_SCALE_OPTIONS.map((opt) => {
        const selected = scale === opt.id;
        return (
          <TooltipTrigger key={opt.id} delay={150}>
            <AriaButton
              data-scale-id={opt.id}
              aria-label={opt.label}
              aria-pressed={selected}
              onPress={() => applyFontScale(opt.id)}
              className={cx(
                "relative z-10 inline-flex h-7 min-w-6.5 cursor-pointer items-center justify-center rounded-full px-1.5 select-none sm:min-w-7 sm:px-2",
                "transition-colors duration-150 ease-out",
                "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                opt.glyphTypeClass,
                selected
                  ? "text-text-primary"
                  : "text-text-secondary hover:text-text-primary",
              )}
            >
              <span dir="ltr">{opt.glyph}</span>
            </AriaButton>
            <Tooltip size="sm">{opt.label}</Tooltip>
          </TooltipTrigger>
        );
      })}
    </div>
  );
}
