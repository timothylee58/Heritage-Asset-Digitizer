"use client";

import { useMemo, useRef, useState } from "react";
import { Box, Workflow } from "lucide-react";
import {
  RiCheckLine,
  RiContrastDrop2Line,
  RiDownload2Line,
  RiFileCopyLine,
  RiGridLine,
  RiSparklingLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Slider } from "@/components/base/slider/slider";
import { toast } from "@/components/base/toast/toast";
import {
  Relief3DViewer,
  type Relief3DViewerHandle,
} from "@/components/shad/relief-3d-viewer";
import { buildBlenderBpyScript } from "@/lib/blender-exporter";
import {
  generateCssBackgroundSnippet,
  generateHeritageSvgMarkup,
  svgMarkupToDataUrl,
} from "@/lib/svg-synthesizer";
import type { SHADAssetPayload } from "@/lib/types";

export interface GeometryStudioProps {
  activeImageSrc: string;
  payload: SHADAssetPayload;
  isRestoring: boolean;
  onRunKilnRestoration: () => void;
}

export function GeometryStudio({
  activeImageSrc,
  payload,
  isRestoring,
  onRunKilnRestoration,
}: GeometryStudioProps) {
  const viewerRef = useRef<Relief3DViewerHandle | null>(null);
  const [loupeSplit, setLoupeSplit] = useState(54);
  const [repeatCount, setRepeatCount] = useState<"1" | "3" | "5">("3");
  const [surfaceMode, setSurfaceMode] = useState<"restored" | "weathered">(
    "restored",
  );
  const [groutWidth, setGroutWidth] = useState(1.5);
  const [roughness, setRoughness] = useState(
    payload.geometry_descriptor.glaze_roughness,
  );
  const [reliefDepth, setReliefDepth] = useState(
    payload.geometry_descriptor.relief_depth_mm,
  );
  const [lightAngle, setLightAngle] = useState(42);
  const [copiedBpy, setCopiedBpy] = useState(false);

  const svgMarkup = useMemo(
    () =>
      generateHeritageSvgMarkup(payload, {
        mode: surfaceMode,
        repeat: Number(repeatCount),
        groutWidth,
      }),
    [payload, surfaceMode, repeatCount, groutWidth],
  );

  const svgDataUrl = useMemo(() => svgMarkupToDataUrl(svgMarkup), [svgMarkup]);
  const restoredCompareUrl = payload.restored_texture_data_url || svgDataUrl;

  const blenderBpyScript = useMemo(
    () => buildBlenderBpyScript(payload),
    [payload],
  );

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.accession_code.toLowerCase()}-${payload.geometry_descriptor.symmetry_group}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Vector repeat downloaded", {
      description: `Saved ${repeatCount}x${repeatCount} crystallographic SVG.`,
    });
  };

  const handleCopyCss = async () => {
    const cssSnippet = generateCssBackgroundSnippet(payload);
    await navigator.clipboard.writeText(cssSnippet);
    toast.success("CSS surface rule copied", {
      description: "Ready to paste into your stylesheet.",
    });
  };

  const handleExportGlb = async () => {
    try {
      await viewerRef.current?.exportGlb(
        `${payload.accession_code.toLowerCase()}-blender-slab.glb`,
      );
      toast.success("Blender .GLB mesh exported", {
        description:
          "Import in Blender via File -> Import -> glTF 2.0 (.glb/.gltf).",
      });
    } catch (err) {
      toast.error("GLB export failed", {
        description: err instanceof Error ? err.message : "Could not export GLB.",
      });
    }
  };

  const handleCopyBpy = async () => {
    await navigator.clipboard.writeText(blenderBpyScript);
    setCopiedBpy(true);
    toast.success("Blender bpy script copied", {
      description: "Paste into Blender 4.x Scripting tab and press Alt+P.",
    });
    window.setTimeout(() => setCopiedBpy(false), 1600);
  };

  const handleDownloadBpy = () => {
    const blob = new Blob([blenderBpyScript], {
      type: "text/x-python;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.accession_code.toLowerCase()}_blender.py`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Blender Python script downloaded", {
      description: "Run via Blender Scripting workspace or blender --python.",
    });
  };

  const isCloth =
    payload.geometry_descriptor.relief_profile === "wax_resist_cloth_weave";

  return (
    <div className="flex flex-col gap-5">
      {/* Frontier Quartet #1: Digital Kiln Restoration Split-Loupe (gemini-nano-banana-2.1) */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <RiContrastDrop2Line
                className="size-4 text-foreground-icon-secondary"
                aria-hidden
              />
              <h3 className="text-headline-medium text-text-primary">
                Digital Kiln & Textile Restoration Loupe
              </h3>
              <Chip variant="caption" color="cyan">
                gemini-nano-banana-2.1
              </Chip>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Compare the chipped/weathered specimen against the orthographic restored surface ({payload.damage_regions.length} damage zones mapped).
            </p>
          </div>

          <Button
            size="small"
            leadingIcon={RiSparklingLine}
            disabled={isRestoring}
            onClick={onRunKilnRestoration}
          >
            {isRestoring
              ? "Synthesizing 1K Restoration..."
              : "Synthesize AI Kiln Restoration"}
          </Button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_1fr]">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default select-none">
            <img
              src={restoredCompareUrl}
              alt="Restored specimen surface"
              className="absolute inset-0 size-full object-cover"
            />
            <div
              style={{ clipPath: `inset(0 ${100 - loupeSplit}% 0 0)` }}
              className="absolute inset-0"
            >
              <img
                src={activeImageSrc}
                alt="Weathered physical specimen"
                className="size-full object-cover"
              />
            </div>

            <div
              aria-hidden
              style={{ left: `${loupeSplit}%` }}
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-background-primary-default shadow-sm"
            />

            <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-md bg-background-primary-default/90 px-2 py-0.5 text-caption-2-medium text-text-secondary">
              As Photographed
            </span>
            <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-md bg-background-primary-default/90 px-2 py-0.5 text-caption-2-medium text-text-primary">
              Kiln Restored
            </span>
          </div>

          <div className="flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <Slider
                label="Conservation Split Curtain"
                value={loupeSplit}
                onChange={setLoupeSplit}
                minValue={0}
                maxValue={100}
                formatValue={(v) => `${v}%`}
              />

              <div className="flex flex-col gap-2">
                <span className="text-caption-1-semibold text-text-secondary">
                  Spatial Damage & Symmetry Repair Plan
                </span>
                {payload.damage_regions.length === 0 ? (
                  <p className="text-body-2-regular text-text-secondary">
                    Minimal surface loss detected; de-hazing restores original pigment saturation.
                  </p>
                ) : (
                  payload.damage_regions.map((dmg, idx) => (
                    <div
                      key={`${dmg.label}-${idx}`}
                      className="flex flex-col gap-0.5 rounded-xl border border-separator-border bg-background-secondary-default p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-body-2-medium text-text-primary">
                          {dmg.label}
                        </span>
                        <Chip
                          variant="caption"
                          color={
                            dmg.severity === "severe"
                              ? "rose"
                              : dmg.severity === "moderate"
                                ? "yellow"
                                : "soft"
                          }
                        >
                          {dmg.severity}
                        </Chip>
                      </div>
                      <p className="text-caption-1-medium text-text-secondary">
                        {dmg.restoration_strategy}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2D Crystallographic Vector Repeat + Interactive 3D Glaze/Relief Slab */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RiGridLine
                className="size-4 text-foreground-icon-secondary"
                aria-hidden
              />
              <h3 className="text-headline-medium text-text-primary">
                Vector Wallpaper Repeat ({payload.geometry_descriptor.symmetry_group})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiFileCopyLine}
                onClick={() => void handleCopyCss()}
              >
                Copy CSS
              </Button>
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiDownload2Line}
                onClick={handleDownloadSvg}
              >
                .SVG
              </Button>
            </div>
          </div>

          <div className="aspect-square max-h-[340px] w-full overflow-hidden rounded-2xl border border-separator-border bg-background-secondary-default p-3">
            <img
              src={svgDataUrl}
              alt="Reconstructed crystallographic tile repeat"
              className="mx-auto h-full rounded-xl object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label="Grid repeat count"
              selectedKeys={[repeatCount]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as
                  | "1"
                  | "3"
                  | "5"
                  | undefined;
                if (next) setRepeatCount(next);
              }}
            >
              <SegmentedControlItem id="1">1x1 Unit</SegmentedControlItem>
              <SegmentedControlItem id="3">3x3 Dado</SegmentedControlItem>
              <SegmentedControlItem id="5">5x5 Field</SegmentedControlItem>
            </SegmentedControl>

            <SegmentedControl
              aria-label="Pigment state"
              selectedKeys={[surfaceMode]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as
                  | "restored"
                  | "weathered"
                  | undefined;
                if (next) setSurfaceMode(next);
              }}
            >
              <SegmentedControlItem id="restored">Restored</SegmentedControlItem>
              <SegmentedControlItem id="weathered">Patina</SegmentedControlItem>
            </SegmentedControl>
          </div>

          <Slider
            label="Mortar / Seam Width (px)"
            value={groutWidth}
            onChange={setGroutWidth}
            minValue={0}
            maxValue={6}
            step={0.5}
            formatValue={(v) => `${v}px`}
          />
        </div>

        {/* 3D PBR Glaze & Cuerda Seca Relief Slab + Direct Blender .GLB Export */}
        <div className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-headline-medium text-text-primary">
                3D Glaze & Relief Slab (Drag to Tilt)
              </h3>
              <p className="text-caption-1-medium text-text-secondary">
                Profile: {payload.geometry_descriptor.relief_profile.replace(/_/g, " ")}
              </p>
            </div>
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiDownload2Line}
              onClick={() => void handleExportGlb()}
            >
              Export .GLB for Blender
            </Button>
          </div>

          <Relief3DViewer
            ref={viewerRef}
            textureUrl={restoredCompareUrl}
            roughness={roughness}
            reliefDepthMm={reliefDepth}
            lightAzimuthDeg={lightAngle}
            isClothProfile={isCloth}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Slider
              label="Roughness"
              value={Math.round(roughness * 100)}
              onChange={(v) => setRoughness(v / 100)}
              minValue={4}
              maxValue={90}
              formatValue={(v) => `${(v / 100).toFixed(2)}`}
            />
            <Slider
              label="Relief (mm)"
              value={Math.round(reliefDepth * 100)}
              onChange={(v) => setReliefDepth(v / 100)}
              minValue={5}
              maxValue={200}
              formatValue={(v) => `${(v / 100).toFixed(2)}mm`}
            />
            <Slider
              label="Raking Light"
              value={lightAngle}
              onChange={setLightAngle}
              minValue={0}
              maxValue={360}
              formatValue={(v) => `${v}°`}
            />
          </div>
        </div>
      </section>

      {/* Blender 4.x Procedural Principled BSDF v2 + Mesh Bridge */}
      <section className="flex flex-col gap-3.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl border border-separator-border bg-background-secondary-default">
              <Box className="size-4 text-foreground-icon-primary" aria-hidden />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-headline-medium text-text-primary">
                  Blender 4.x Python Bridge (bpy)
                </h3>
                <Chip variant="caption" color="orange">
                  Principled BSDF v2
                </Chip>
              </div>
              <p className="text-caption-1-medium text-text-secondary">
                Generates a 200mm beveled shophouse tile (or Batik mesh) with linear-RGB ColorRamp stops, clearcoat glaze, and cuerda seca bump nodes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={copiedBpy ? RiCheckLine : RiFileCopyLine}
              onClick={() => void handleCopyBpy()}
            >
              {copiedBpy ? "Copied bpy" : "Copy bpy Script"}
            </Button>
            <Button
              size="small"
              leadingIcon={RiDownload2Line}
              onClick={handleDownloadBpy}
            >
              Download _blender.py
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-background-secondary-default px-3 py-2">
          <Workflow
            className="size-4 shrink-0 text-foreground-icon-secondary"
            aria-hidden
          />
          <span className="text-caption-1-medium text-text-secondary">
            CLI headless run:{" "}
            <code dir="ltr" className="font-mono text-text-primary">
              blender --python {payload.accession_code.toLowerCase()}_blender.py
            </code>
          </span>
        </div>

        <pre
          dir="ltr"
          className="max-h-64 overflow-auto rounded-2xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
        >
          <code>{blenderBpyScript}</code>
        </pre>
      </section>
    </div>
  );
}
