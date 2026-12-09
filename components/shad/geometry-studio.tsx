"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  RiCamera3Line,
  RiCheckLine,
  RiContrastDrop2Line,
  RiDownload2Line,
  RiFileCopyLine,
} from "@remixicon/react";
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
  type StudioLightingPreset,
  type TileGridCount,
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

  // 3D Studio controls
  const [tileGrid, setTileGrid] = useState<TileGridCount>(2);
  const [slabTextureMode, setSlabTextureMode] = useState<"restored" | "patina">(
    "restored",
  );
  const [lightingPreset, setLightingPreset] =
    useState<StudioLightingPreset>("museum");
  const [studioExpanded, setStudioExpanded] = useState(false);
  const [roughness, setRoughness] = useState(
    payload.geometry_descriptor.glaze_roughness,
  );
  const [reliefDepth, setReliefDepth] = useState(
    payload.geometry_descriptor.relief_depth_mm,
  );
  const [lightAngle, setLightAngle] = useState(42);

  // 2D Conservation Loupe & Vector Repeat controls
  const [loupeSplit, setLoupeSplit] = useState(54);
  const [repeatCount, setRepeatCount] = useState<"1" | "3" | "5">("3");
  const [surfaceMode, setSurfaceMode] = useState<"restored" | "weathered">(
    "restored",
  );
  const [groutWidth, setGroutWidth] = useState(1.5);
  const [copiedBpy, setCopiedBpy] = useState(false);

  useEffect(() => {
    setRoughness(payload.geometry_descriptor.glaze_roughness);
    setReliefDepth(payload.geometry_descriptor.relief_depth_mm);
  }, [
    payload.accession_code,
    payload.geometry_descriptor.glaze_roughness,
    payload.geometry_descriptor.relief_depth_mm,
  ]);

  const unitRestoredSvgDataUrl = useMemo(() => {
    const unitSvg = generateHeritageSvgMarkup(payload, {
      mode: "restored",
      repeat: 1,
      groutWidth: 0,
      showWeatheringOverlay: false,
    });
    return svgMarkupToDataUrl(unitSvg);
  }, [payload]);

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
  const restoredUnitUrl =
    payload.restored_texture_data_url || unitRestoredSvgDataUrl;
  const active3DTextureUrl =
    slabTextureMode === "restored" ? restoredUnitUrl : activeImageSrc;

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
        `${payload.accession_code.toLowerCase()}-${tileGrid}x${tileGrid}-slab.glb`,
      );
      toast.success("Blender .glb assembly exported", {
        description: `Exported ${tileGrid}x${tileGrid} 3D mesh for glTF 2.0 import.`,
      });
    } catch (err) {
      toast.error("GLB export failed", {
        description:
          err instanceof Error ? err.message : "Could not export GLB.",
      });
    }
  };

  const handleSnapshotPng = async () => {
    await viewerRef.current?.capturePng(
      `${payload.accession_code.toLowerCase()}-3d-render.png`,
    );
    toast.success("3D studio render saved", {
      description: "Downloaded high-DPI PNG snapshot.",
    });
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
      {/* Hero Moment #2: 3D Architectural Glaze & Relief Studio */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-headline-medium text-text-primary">
              3D glaze & relief studio
            </h3>
            <p className="text-body-2-regular text-text-secondary">
              Inspect{" "}
              {payload.geometry_descriptor.relief_profile.replace(/_/g, " ")}{" "}
              topography across beveled shophouse dado assemblies
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiCamera3Line}
              onClick={() => void handleSnapshotPng()}
            >
              Snapshot .png
            </Button>
            <Button
              size="small"
              leadingIcon={RiDownload2Line}
              onClick={() => void handleExportGlb()}
            >
              Export .glb ({tileGrid}×{tileGrid})
            </Button>
          </div>
        </div>

        {/* Studio Mode Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-secondary-default px-4 py-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-caption-1-medium text-text-secondary">
                Assembly
              </span>
              <SegmentedControl
                aria-label="3D tile assembly size"
                selectedKeys={[String(tileGrid)]}
                onSelectionChange={(keys) => {
                  const raw = [...(keys as Set<string>)][0];
                  if (raw === "1" || raw === "2" || raw === "3") {
                    setTileGrid(Number(raw) as TileGridCount);
                  }
                }}
              >
                <SegmentedControlItem id="1">1×1</SegmentedControlItem>
                <SegmentedControlItem id="2">2×2</SegmentedControlItem>
                <SegmentedControlItem id="3">3×3</SegmentedControlItem>
              </SegmentedControl>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-caption-1-medium text-text-secondary">
                Surface
              </span>
              <SegmentedControl
                aria-label="3D slab surface state"
                selectedKeys={[slabTextureMode]}
                onSelectionChange={(keys) => {
                  const next = [...(keys as Set<string>)][0] as
                    | "restored"
                    | "patina"
                    | undefined;
                  if (next) setSlabTextureMode(next);
                }}
              >
                <SegmentedControlItem id="restored">
                  Restored
                </SegmentedControlItem>
                <SegmentedControlItem id="patina">Patina</SegmentedControlItem>
              </SegmentedControl>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-caption-1-medium text-text-secondary">
              Lighting
            </span>
            <SegmentedControl
              aria-label="3D studio lighting preset"
              selectedKeys={[lightingPreset]}
              onSelectionChange={(keys) => {
                const next = [...(keys as Set<string>)][0] as
                  | StudioLightingPreset
                  | undefined;
                if (next) setLightingPreset(next);
              }}
            >
              <SegmentedControlItem id="museum">Museum</SegmentedControlItem>
              <SegmentedControlItem id="shophouse">
                Shophouse
              </SegmentedControlItem>
              <SegmentedControlItem id="raking">Raking</SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>

        {/* Interactive Three.js PBR Stage */}
        <Relief3DViewer
          ref={viewerRef}
          textureUrl={active3DTextureUrl}
          roughness={roughness}
          reliefDepthMm={reliefDepth}
          lightAzimuthDeg={lightAngle}
          isClothProfile={isCloth}
          tileGrid={tileGrid}
          symmetryGroup={payload.geometry_descriptor.symmetry_group}
          lightingPreset={lightingPreset}
          expanded={studioExpanded}
          onExpandedChange={setStudioExpanded}
        />

        {/* Physical Material Optics & Grazing Light Sliders */}
        <div className="grid gap-4 rounded-xl border border-separator-border bg-background-secondary-default p-4 sm:grid-cols-3">
          <Slider
            label={isCloth ? "Cotton weave matte" : "Glaze roughness"}
            value={Math.round(roughness * 100)}
            onChange={(v) => setRoughness(v / 100)}
            minValue={4}
            maxValue={90}
            formatValue={(v) => `${(v / 100).toFixed(2)}`}
          />
          <Slider
            label={isCloth ? "Weave & wax relief" : "Cuerda seca relief"}
            value={Math.round(reliefDepth * 100)}
            onChange={(v) => setReliefDepth(v / 100)}
            minValue={5}
            maxValue={200}
            formatValue={(v) => `${(v / 100).toFixed(2)} mm`}
          />
          <Slider
            label="Key light azimuth"
            value={lightAngle}
            onChange={setLightAngle}
            minValue={0}
            maxValue={360}
            formatValue={(v) => `${v}°`}
          />
        </div>
      </section>

      {/* Two-Column Conservation Split-Loupe + 2D Crystallographic Vector Repeat */}
      <section className="grid gap-5 xl:grid-cols-2">
        {/* Digital Kiln Restoration Split-Loupe */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-headline-medium text-text-primary">
                Kiln restoration loupe
              </h3>

              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiContrastDrop2Line}
                disabled={isRestoring}
                onClick={onRunKilnRestoration}
              >
                {isRestoring ? "Synthesizing 1K..." : "Run kiln restoration"}
              </Button>
            </div>

            <p className="text-body-2-regular text-text-secondary">
              Compare weathered specimen against orthographic 1:1 restoration (
              {payload.damage_regions.length} damage zones mapped)
            </p>

            {/* Physical coordinate split-curtain frame */}
            <div className="relative mx-auto aspect-square max-h-84 w-full overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default select-none">
              <img
                src={restoredUnitUrl}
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

              <span className="pointer-events-none absolute top-2 left-2 rounded-md bg-background-primary-default/90 px-2 py-0.5 text-caption-2-medium text-text-secondary">
                Photographed
              </span>
              <span className="pointer-events-none absolute top-2 right-2 rounded-md bg-background-primary-default/90 px-2 py-0.5 text-caption-2-medium text-text-primary">
                Restored
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <Slider
              label="Split curtain"
              value={loupeSplit}
              onChange={setLoupeSplit}
              minValue={0}
              maxValue={100}
              formatValue={(v) => `${v}%`}
            />

            <div className="flex flex-col gap-2">
              <span className="text-caption-1-medium text-text-tertiary">
                Damage & symmetry repair plan
              </span>
              {payload.damage_regions.length === 0 ? (
                <p className="text-body-2-regular text-text-secondary">
                  Minimal surface loss detected; de-hazing restores original pigment saturation
                </p>
              ) : (
                payload.damage_regions.slice(0, 2).map((dmg, idx) => (
                  <div
                    key={`${dmg.label}-${idx}`}
                    className="flex flex-col gap-0.5 rounded-xl border border-separator-border bg-background-secondary-default p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-body-2-medium text-text-primary">
                        {dmg.label}
                      </span>
                      <span className="font-mono text-caption-2-medium text-text-tertiary">
                        {dmg.severity}
                      </span>
                    </div>
                    <p className="text-caption-1-regular text-text-secondary">
                      {dmg.restoration_strategy}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* 2D Crystallographic Vector Wallpaper Repeat */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-headline-medium text-text-primary">
                Vector repeat (
                <bdi dir="ltr">{payload.geometry_descriptor.symmetry_group}</bdi>
                )
              </h3>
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
                  Download .svg
                </Button>
              </div>
            </div>

            <p className="text-body-2-regular text-text-secondary">
              Resolution-independent crystallographic tessellation for UI surfaces, borders, and CNC stencils
            </p>

            <div className="aspect-square max-h-84 w-full overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default p-3">
              <img
                src={svgDataUrl}
                alt="Reconstructed crystallographic tile repeat"
                className="mx-auto h-full rounded-lg object-contain"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3">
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
                <SegmentedControlItem id="1">1×1 unit</SegmentedControlItem>
                <SegmentedControlItem id="3">3×3 dado</SegmentedControlItem>
                <SegmentedControlItem id="5">5×5 field</SegmentedControlItem>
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
                <SegmentedControlItem id="restored">
                  Restored
                </SegmentedControlItem>
                <SegmentedControlItem id="weathered">
                  Patina
                </SegmentedControlItem>
              </SegmentedControl>
            </div>

            <Slider
              label="Mortar seam width"
              value={groutWidth}
              onChange={setGroutWidth}
              minValue={0}
              maxValue={6}
              step={0.5}
              formatValue={(v) => `${v} px`}
            />
          </div>
        </div>
      </section>

      {/* Blender 4.x Procedural Principled BSDF v2 + Mesh Bridge */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline gap-2">
              <h3 className="text-headline-medium text-text-primary">
                Blender 4.x Python bridge
              </h3>
              <span
                dir="ltr"
                className="font-mono text-caption-1-medium text-text-tertiary"
              >
                bpy · Principled BSDF v2
              </span>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Generates a 200 mm beveled shophouse tile or Batik mesh with linear-RGB ColorRamp stops, clearcoat glaze, and relief bump nodes
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={copiedBpy ? RiCheckLine : RiFileCopyLine}
              onClick={() => void handleCopyBpy()}
            >
              {copiedBpy ? "Copied" : "Copy bpy"}
            </Button>
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiDownload2Line}
              onClick={handleDownloadBpy}
            >
              Download .py
            </Button>
          </div>
        </div>

        <pre
          dir="ltr"
          className="max-h-64 overflow-auto rounded-xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
        >
          <code>{blenderBpyScript}</code>
        </pre>
      </section>
    </div>
  );
}
