"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  RiArrowRightLine,
  RiCheckLine,
  RiFileCopyLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { buildBoardUIAccentRamp } from "@/lib/color";
import {
  generateHeritageSvgMarkup,
  svgMarkupToDataUrl,
} from "@/lib/svg-synthesizer";
import type { SHADAssetPayload } from "@/lib/types";
import { cx } from "@/utils/cx";

export interface PaletteTokensPanelProps {
  payload: SHADAssetPayload;
  applyGlobalAccent: boolean;
  onApplyGlobalAccentChange: (enabled: boolean, seedHex: string) => void;
  isRefining: boolean;
  onRefineTokens: (instruction: string) => void;
}

const QUICK_REFINEMENTS = [
  "Re-grade restored stops for WCAG AAA contrast on dark surfaces",
  "Shift primary UI accent toward the secondary floral enamel pigment",
  "Adapt palette for a Penang heritage boutique hospitality pass",
];

export function PaletteTokensPanel({
  payload,
  applyGlobalAccent,
  onApplyGlobalAccentChange,
  isRefining,
  onRefineTokens,
}: PaletteTokensPanelProps) {
  const [selectedSwatchIdx, setSelectedSwatchIdx] = useState(1);
  const [tokenFormat, setTokenFormat] = useState<"tw4" | "tw3" | "w3c">("tw4");
  const [refineInput, setRefineInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const swatches = payload.color_system.swatches;
  const activeSwatch =
    swatches[Math.min(selectedSwatchIdx, swatches.length - 1)] ?? swatches[0];

  const scopedAccentVars = useMemo(() => {
    if (!activeSwatch) return {};
    return buildBoardUIAccentRamp(activeSwatch.restored_hex);
  }, [activeSwatch]);

  const friezeDataUrl = useMemo(() => {
    const svg = generateHeritageSvgMarkup(payload, {
      mode: "restored",
      repeat: 1,
      groutWidth: 0,
      showWeatheringOverlay: false,
    });
    return svgMarkupToDataUrl(svg);
  }, [payload]);

  const handleCopy = async (id: string, value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    toast.success(`${label} copied`, {
      description: "Saved to clipboard.",
    });
    window.setTimeout(
      () => setCopiedId((prev) => (prev === id ? null : prev)),
      1600,
    );
  };

  const formattedCode =
    tokenFormat === "tw4"
      ? payload.color_system.tailwind_v4_theme_css
      : tokenFormat === "tw3"
        ? payload.color_system.tailwind_config
        : payload.color_system.w3c_design_tokens_json;

  const handleSubmitRefinement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineInput.trim()) return;
    onRefineTokens(refineInput.trim());
    setRefineInput("");
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Swatch-to-Design-Token Ledger */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-headline-medium text-text-primary">
              Weathered patina vs restored pigments
            </h3>
            <p className="text-body-2-regular text-text-secondary">
              {payload.color_system.pigment_chemistry_note}
            </p>
          </div>
          <Switch
            size="sm"
            isSelected={applyGlobalAccent}
            onChange={(checked) =>
              onApplyGlobalAccentChange(
                checked,
                activeSwatch?.restored_hex ?? "#196E67",
              )
            }
          >
            Tint workbench with active pigment
          </Switch>
        </div>

        {/* Swatch Selector Cards */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {swatches.map((sw, idx) => {
            const isSelected = idx === selectedSwatchIdx;
            return (
              <div
                key={`${sw.name}-${idx}`}
                onClick={() => {
                  setSelectedSwatchIdx(idx);
                  if (applyGlobalAccent) {
                    onApplyGlobalAccentChange(true, sw.restored_hex);
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedSwatchIdx(idx);
                  }
                }}
                className={cx(
                  "flex cursor-pointer flex-col gap-3 rounded-xl border p-3 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  isSelected
                    ? "border-accent-500 bg-background-secondary-default"
                    : "border-border-button-default bg-background-primary-default hover:bg-background-secondary-hover",
                )}
              >
                {/* Dual Weathered -> Restored Split Well */}
                <div className="flex h-16 w-full overflow-hidden rounded-lg border border-separator-border">
                  <div
                    style={{ backgroundColor: sw.weathered_hex }}
                    title={`Weathered: ${sw.weathered_hex}`}
                    className="flex flex-1 items-end p-1.5"
                  >
                    <span className="rounded bg-background-primary-default/85 px-1 py-0.5 text-caption-2-medium text-text-secondary">
                      Patina
                    </span>
                  </div>
                  <div
                    style={{ backgroundColor: sw.restored_hex }}
                    title={`Restored: ${sw.restored_hex}`}
                    className="flex flex-1 items-end justify-end p-1.5"
                  >
                    <span className="rounded bg-background-primary-default/90 px-1 py-0.5 text-caption-2-medium text-text-primary">
                      Restored
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-body-2-medium text-text-primary">
                      {idx + 1}. {sw.name}
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-caption-2-medium text-text-tertiary tabular-nums"
                    >
                      {sw.coverage_pct}%
                    </span>
                  </div>
                  <span className="text-caption-1-regular text-text-secondary">
                    {sw.role.replace(/_/g, " ")}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1 border-t border-separator-border pt-2">
                  <code
                    dir="ltr"
                    className="font-mono text-caption-1-medium text-text-primary"
                  >
                    {sw.restored_hex}
                  </code>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleCopy(`hex-${idx}`, sw.restored_hex, sw.name);
                    }}
                    className="cursor-pointer rounded-md px-1.5 py-0.5 text-caption-2-medium text-text-secondary transition-colors hover:bg-background-tertiary-default hover:text-text-primary"
                  >
                    {copiedId === `hex-${idx}` ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Swatch Colorimetry & Usage Row */}
        {activeSwatch && (
          <div className="grid gap-4 rounded-xl border border-separator-border bg-background-secondary-default p-4 lg:grid-cols-3">
            <div className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                OKLCH coordinates
              </span>
              <code
                dir="ltr"
                className="font-mono text-body-2-medium text-text-primary"
              >
                {activeSwatch.restored_oklch}
              </code>
              <span
                dir="ltr"
                className="font-mono text-caption-1-regular text-text-tertiary"
              >
                Patina: {activeSwatch.weathered_hex} ({activeSwatch.weathered_oklch})
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                WCAG 2.1 contrast
              </span>
              <span
                dir="ltr"
                className="font-mono text-body-2-medium text-text-primary tabular-nums"
              >
                On light {activeSwatch.wcag_on_light}:1 · On dark{" "}
                {activeSwatch.wcag_on_dark}:1
              </span>
              <span className="text-caption-1-regular text-text-secondary">
                {activeSwatch.wcag_on_light >= 4.5 ||
                activeSwatch.wcag_on_dark >= 4.5
                  ? "Passes 4.5:1 AA body text threshold"
                  : "Reserve for borders, fills, or large display accents"}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                Design-system role
              </span>
              <p className="text-body-2-regular text-text-primary">
                {activeSwatch.ai_usage_note}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Live Component Preview + Multi-Turn Refinement */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div
          style={scopedAccentVars as CSSProperties}
          className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-headline-medium text-text-primary">
              Live UI token preview
            </h3>
            <span
              dir="ltr"
              className="font-mono text-caption-1-medium text-text-tertiary"
            >
              11-step OKLCH ramp
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-border-button-default bg-background-secondary-default">
            <div
              style={{
                backgroundImage: `url("${friezeDataUrl}")`,
                backgroundSize: "64px 64px",
                backgroundRepeat: "repeat-x",
              }}
              className="h-12 w-full border-b border-border-button-default"
            />
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-body-medium text-text-primary">
                    Straits architectural pass
                  </p>
                  <p className="text-caption-1-regular text-text-secondary">
                    Accent: {activeSwatch?.name} (
                    <bdi dir="ltr">{activeSwatch?.restored_hex}</bdi>)
                  </p>
                </div>
                <span
                  dir="ltr"
                  className="rounded-md border border-separator-border bg-background-primary-default px-2 py-0.5 font-mono text-caption-1-medium text-text-secondary"
                >
                  {payload.geometry_descriptor.symmetry_group}
                </span>
              </div>

              <div className="grid grid-cols-11 gap-1">
                {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(
                  (stop) => (
                    <div
                      key={stop}
                      title={`--color-accent-${stop}: ${scopedAccentVars[`--color-accent-${stop}`] ?? ""}`}
                      style={{
                        backgroundColor:
                          scopedAccentVars[`--color-accent-${stop}`],
                      }}
                      className="h-6 rounded-sm border border-separator-border"
                    />
                  ),
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button size="small" trailingIcon={RiArrowRightLine}>
                  Primary action
                </Button>
                <Button variant="secondary" size="small">
                  Secondary
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Stateful Multi-Turn Refinement */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-headline-medium text-text-primary">
                Multi-turn token refinement
              </h3>
              <span className="font-mono text-caption-1-medium text-text-tertiary">
                {payload.interaction_id ? "Session linked" : "Turn 1 ready"}
              </span>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Adjust contrast, accent stops, or usage rules across turns without re-uploading the specimen image
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_REFINEMENTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isRefining}
                onClick={() => onRefineTokens(prompt)}
                className="cursor-pointer rounded-lg border border-border-button-default bg-background-secondary-default px-3 py-1.5 text-start text-caption-1-medium text-text-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmitRefinement} className="flex items-end gap-2">
            <Input
              label="Refinement instruction"
              placeholder="Warm ground stop for editorial reading mode"
              value={refineInput}
              onChange={setRefineInput}
              className="min-w-0 flex-1"
            />
            <Button
              type="submit"
              size="medium"
              disabled={isRefining || !refineInput.trim()}
            >
              {isRefining ? "Refining..." : "Apply"}
            </Button>
          </form>

          {payload.refinement_history && payload.refinement_history.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-xl border border-separator-border bg-background-secondary-default p-3">
              <span className="text-caption-1-medium text-text-tertiary">
                Refinement history ({payload.refinement_history.length})
              </span>
              {payload.refinement_history.slice(-2).map((turn, idx) => (
                <div
                  key={`${turn.timestamp}-${idx}`}
                  className="flex items-center justify-between gap-2 text-caption-1-medium"
                >
                  <span className="truncate text-text-primary">
                    &ldquo;{turn.instruction}&rdquo;
                  </span>
                  <span
                    dir="ltr"
                    className="shrink-0 font-mono text-text-tertiary tabular-nums"
                  >
                    {turn.timestamp}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Tailwind CSS v4 / v3 / W3C Design Tokens Exporter */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-headline-medium text-text-primary">
            Production token sheet
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              aria-label="Design token output format"
              selectedKeys={[tokenFormat]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as
                  | "tw4"
                  | "tw3"
                  | "w3c"
                  | undefined;
                if (next) setTokenFormat(next);
              }}
            >
              <SegmentedControlItem id="tw4">
                Tailwind v4 @theme
              </SegmentedControlItem>
              <SegmentedControlItem id="tw3">
                Tailwind v3 config
              </SegmentedControlItem>
              <SegmentedControlItem id="w3c">
                W3C .tokens.json
              </SegmentedControlItem>
            </SegmentedControl>

            <Button
              variant="secondary"
              size="small"
              leadingIcon={copiedId === "tokens" ? RiCheckLine : RiFileCopyLine}
              onClick={() =>
                void handleCopy("tokens", formattedCode, "Design token sheet")
              }
            >
              {copiedId === "tokens" ? "Copied" : "Copy tokens"}
            </Button>
          </div>
        </div>

        <pre
          dir="ltr"
          className="max-h-72 overflow-auto rounded-xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
        >
          <code>{formattedCode}</code>
        </pre>
      </section>
    </div>
  );
}
