"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  RiArchiveDrawerLine,
  RiBox3Line,
  RiCodeBoxLine,
  RiCommandLine,
  RiFileCopyLine,
  RiFontSize2,
  RiKey2Line,
  RiPaletteLine,
  RiScan2Line,
  RiSparklingLine,
} from "@remixicon/react";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Chip } from "@/components/base/badges/chip";
import { StatusDot } from "@/components/base/badges/status-dot";
import { Button } from "@/components/base/buttons/button";
import {
  CommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from "@/components/base/command-palette/command-palette";
import { Input } from "@/components/base/input/input";
import { Kbd } from "@/components/base/kbd/kbd";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { Select, SelectItem } from "@/components/base/select/select";
import { Tab, TabList, TabPanel, Tabs } from "@/components/base/tabs/tabs";
import { toast } from "@/components/base/toast/toast";
import {
  ScrollFade,
  useScrollFade,
} from "@/components/foundations/scroll-fade/scroll-fade";
import { CapturePanel } from "@/components/shad/capture-panel";
import { DossierPanel } from "@/components/shad/dossier-panel";
import {
  FONT_SCALE_OPTIONS,
  FontSizeControl,
  applyFontScale,
  type FontScale,
} from "@/components/shad/font-size-control";
import { GeometryStudio } from "@/components/shad/geometry-studio";
import { PaletteTokensPanel } from "@/components/shad/palette-tokens-panel";
import { PayloadExportPanel } from "@/components/shad/payload-export-panel";
import { buildBlenderBpyScript } from "@/lib/blender-exporter";
import { buildBoardUIAccentRamp } from "@/lib/color";
import { STRAITS_SPECIMEN_PRESETS } from "@/lib/presets";
import type { HeritageSpecimenPreset, SHADAssetPayload } from "@/lib/types";

const STORAGE_KEY_NAME = "shad_gemini_api_key";

/**
 * Converts any SVG or image URL into a raster JPEG data URL so Gemini 4 Vision
 * and gemini-nano-banana-2.1 can analyze built-in presets or uploaded images alike.
 */
async function ensureRasterDataUrl(src: string): Promise<string> {
  if (/^data:image\/(jpeg|png|webp|heic|heif);base64,/i.test(src)) {
    return src;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 960;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas context unavailable."));
        return;
      }
      ctx.fillStyle = "#F4EFE4";
      ctx.fillRect(0, 0, 960, 960);
      ctx.drawImage(img, 0, 0, 960, 960);
      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    img.onerror = () => reject(new Error("Could not rasterize specimen image."));
    img.src = src;
  });
}

function SHADTileEmblem() {
  return (
    <div
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border-button-default bg-background-primary-default"
    >
      <svg
        viewBox="0 0 28 28"
        className="size-5 text-foreground-icon-primary"
        fill="none"
      >
        <rect x="2.5" y="2.5" width="23" height="23" rx="4" stroke="currentColor" strokeWidth="1.8" />
        <polygon points="14,5 23,14 14,23 5,14" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="14" cy="14" r="3.2" fill="currentColor" />
      </svg>
    </div>
  );
}

export function SHADWorkbench() {
  const initialPreset = STRAITS_SPECIMEN_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialPreset.id,
  );
  const [activeImageSrc, setActiveImageSrc] = useState<string>(
    initialPreset.specimen_image_svg_data_url,
  );
  const [payload, setPayload] = useState<SHADAssetPayload>(
    initialPreset.payload,
  );
  const [fieldNote, setFieldNote] = useState<string>(initialPreset.field_note);
  const [selectedModel, setSelectedModel] = useState<
    "gemini-4-hydrogen" | "gemini-4-carbon"
  >("gemini-4-hydrogen");
  const [enableCodeExecution, setEnableCodeExecution] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("dossier");

  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [userApiKey, setUserApiKey] = useState("");
  const [draftApiKey, setDraftApiKey] = useState("");
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [isDigitizing, setIsDigitizing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [thinkingLabel, setThinkingLabel] = useState<string | null>(null);

  const [globalAccentHex, setGlobalAccentHex] = useState<string | null>(null);

  const prefersReducedMotion = useReducedMotion();
  const scrollFade = useScrollFade();

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY_NAME) ?? "";
    if (saved) {
      setUserApiKey(saved);
      setDraftApiKey(saved);
    }
    fetch("/api/status")
      .then((res) => res.json())
      .then((data: { serverKeyConfigured?: boolean }) => {
        setServerKeyConfigured(Boolean(data.serverKeyConfigured));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const hasLiveKey = serverKeyConfigured || userApiKey.trim().length > 0;

  const globalAccentVars = useMemo(() => {
    if (!globalAccentHex) return undefined;
    return buildBoardUIAccentRamp(globalAccentHex) as CSSProperties;
  }, [globalAccentHex]);

  const handleSelectPreset = useCallback((preset: HeritageSpecimenPreset) => {
    setActivePresetId(preset.id);
    setActiveImageSrc(preset.specimen_image_svg_data_url);
    setPayload(preset.payload);
    setFieldNote(preset.field_note);
    if (globalAccentHex) {
      const primary =
        preset.payload.color_system.swatches[1]?.restored_hex ??
        preset.payload.color_system.swatches[0]?.restored_hex;
      if (primary) setGlobalAccentHex(primary);
    }
  }, [globalAccentHex]);

  const handleUploadDataUrl = useCallback((dataUrl: string, fileName: string) => {
    setActivePresetId(null);
    setActiveImageSrc(dataUrl);
    setFieldNote(`Uploaded field specimen: ${fileName}`);
  }, []);

  const buildAuthHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (userApiKey.trim()) {
      headers["x-gemini-api-key"] = userApiKey.trim();
    }
    return headers;
  }, [userApiKey]);

  const handleDigitizeLive = useCallback(async () => {
    if (!hasLiveKey) {
      setKeyModalOpen(true);
      toast.info("Gemini API key needed for live inference", {
        description:
          "Enter a Gemini API key in the modal, or explore the 4 pre-digitized Straits specimens.",
      });
      return;
    }

    setIsDigitizing(true);
    setThinkingLabel(
      enableCodeExecution
        ? `Running ${selectedModel} Cultural Archivist + Sandbox Python colorimetry + gemini-decision-1 gate...`
        : `Running ${selectedModel} Cultural Archivist + gemini-decision-1 gate...`,
    );

    try {
      const rasterBase64 = await ensureRasterDataUrl(activeImageSrc);
      const res = await fetch("/api/digitize", {
        method: "POST",
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          imageBase64: rasterBase64,
          fieldNote,
          model: selectedModel,
          enableCodeExecution,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Digitization request failed.");
      }

      setPayload(data as SHADAssetPayload);
      toast.success("Heritage specimen digitized", {
        description: `${data.motif_metadata.specimen_title} (${data.geometry_descriptor.symmetry_group}) extracted.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Digitization failed.";
      toast.error("Gemini 4 Digitization Error", { description: msg });
    } finally {
      setIsDigitizing(false);
      setThinkingLabel(null);
    }
  }, [
    activeImageSrc,
    buildAuthHeaders,
    enableCodeExecution,
    fieldNote,
    hasLiveKey,
    selectedModel,
  ]);

  const handleRunKilnRestoration = useCallback(async () => {
    if (!hasLiveKey) {
      setKeyModalOpen(true);
      toast.info("Gemini API key needed for AI kiln restoration", {
        description:
          "Connect a Gemini API key to synthesize a 1K restored tile with gemini-nano-banana-2.1.",
      });
      return;
    }

    setIsRestoring(true);
    setThinkingLabel(
      "Synthesizing orthographic 1:1 kiln restoration via gemini-nano-banana-2.1...",
    );

    try {
      const rasterBase64 = await ensureRasterDataUrl(activeImageSrc);
      const res = await fetch("/api/restore", {
        method: "POST",
        headers: buildAuthHeaders(),
        body: JSON.stringify({
          imageBase64: rasterBase64,
          payload,
        }),
      });

      const data = (await res.json()) as {
        restoredDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.restoredDataUrl) {
        throw new Error(data.error || "Kiln restoration failed.");
      }

      setPayload((prev) => ({
        ...prev,
        restored_texture_data_url: data.restoredDataUrl,
      }));
      toast.success("Digital kiln restoration complete", {
        description: "Updated Conservation Loupe and 3D PBR slab texture.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Kiln restoration failed.";
      toast.error("Restoration Error", { description: msg });
    } finally {
      setIsRestoring(false);
      setThinkingLabel(null);
    }
  }, [activeImageSrc, buildAuthHeaders, hasLiveKey, payload]);

  const handleRefineTokens = useCallback(
    async (instruction: string) => {
      if (!hasLiveKey) {
        setKeyModalOpen(true);
        toast.info("Gemini API key needed for stateful refinement", {
          description: "Connect a Gemini API key to run multi-turn token adaptations.",
        });
        return;
      }

      setIsRefining(true);
      setThinkingLabel(
        `Applying stateful refinement via ${selectedModel} (previous_interaction_id)...`,
      );

      try {
        const res = await fetch("/api/refine", {
          method: "POST",
          headers: buildAuthHeaders(),
          body: JSON.stringify({
            instruction,
            previousInteractionId: payload.interaction_id,
            currentPayload: payload,
            model: selectedModel,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Refinement failed.");
        }

        setPayload(data as SHADAssetPayload);
        toast.success("Design tokens refined", {
          description: instruction,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Refinement failed.";
        toast.error("Refinement Error", { description: msg });
      } finally {
        setIsRefining(false);
        setThinkingLabel(null);
      }
    },
    [buildAuthHeaders, hasLiveKey, payload, selectedModel],
  );

  const handleSaveApiKey = (close: () => void) => {
    const trimmed = draftApiKey.trim();
    if (trimmed) {
      window.localStorage.setItem(STORAGE_KEY_NAME, trimmed);
      setUserApiKey(trimmed);
      toast.success("Gemini API key saved locally", {
        description: "Live Gemini 4 Frontier Quartet endpoints are active.",
      });
    } else {
      window.localStorage.removeItem(STORAGE_KEY_NAME);
      setUserApiKey("");
      toast.info("Local API key cleared", {
        description: serverKeyConfigured
          ? "Using server GEMINI_API_KEY."
          : "Reverted to Straits Reference Vault mode.",
      });
    }
    close();
  };

  return (
    <div
      style={globalAccentVars}
      className="flex min-h-screen flex-col bg-background-full text-text-primary lg:h-screen lg:overflow-hidden"
    >
      {/* Stationary Top Conservation Header (Outside Scroll Regions) */}
      <header className="shrink-0 border-b border-border-button-default bg-background-primary-default px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2.5 md:flex-row md:items-center md:justify-between md:gap-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <SHADTileEmblem />
            <div className="flex min-w-0 flex-col">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="shrink-0 text-title-2-medium text-text-primary">
                  SHAD
                </h1>
                <span className="hidden truncate text-body-regular text-text-secondary xl:inline">
                  The Straits Heritage Asset Digitizer
                </span>
              </div>
              <p className="hidden truncate text-caption-1-medium text-text-tertiary sm:block">
                George Town · Katong · Malacca — Physical Motif to Design System Pipeline
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:flex-nowrap">
            <Select
              size="sm"
              aria-label="Gemini 4 Archivist Model"
              selectedKey={selectedModel}
              onSelectionChange={(key) => {
                if (key === "gemini-4-hydrogen" || key === "gemini-4-carbon") {
                  setSelectedModel(key);
                }
              }}
              className="min-w-0 flex-1 sm:flex-initial"
              triggerClassName="h-8 rounded-lg px-2.5 sm:min-w-44 lg:min-w-50"
            >
              <SelectItem
                id="gemini-4-hydrogen"
                textValue="Gemini 4 Hydrogen · Fast Field"
              >
                Gemini 4 Hydrogen · Fast Field
              </SelectItem>
              <SelectItem
                id="gemini-4-carbon"
                textValue="Gemini 4 Carbon · Deep Archivist"
              >
                Gemini 4 Carbon · Deep Archivist
              </SelectItem>
            </Select>

            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiKey2Line}
              onClick={() => {
                setDraftApiKey(userApiKey);
                setKeyModalOpen(true);
              }}
              className="shrink-0"
            >
              <span className="flex items-center gap-1.5">
                <StatusDot color={hasLiveKey ? "green" : "yellow"} />
                <span>{hasLiveKey ? "Gemini 4 Live" : "API Key"}</span>
              </span>
            </Button>

            {/* Keep Commands & minimized Dark/Light toggle paired together across all viewports */}
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiCommandLine}
                aria-label="Open command palette"
                onClick={() => setPaletteOpen(true)}
              >
                <span className="hidden lg:inline">Commands</span>
                <Kbd className="hidden sm:inline-flex">⌘K</Kbd>
              </Button>

              <ThemeToggle
                collapsed
                className="size-8 shrink-0 rounded-lg border border-border-button-default bg-background-primary-default shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover active:border-border-button-active active:bg-background-primary-active [&>svg]:size-4"
              />
            </div>

            <FontSizeControl className="shrink-0" />
          </div>
        </div>
      </header>

      {/* Main Two-Column Conservation Bench */}
      <div className="mx-auto flex w-full max-w-[1600px] min-h-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:flex-row">
        {/* Left Rail: Camera Logo + Capture + Straits Specimen Vault (Independent ScrollFade on desktop) */}
        <div className="relative min-h-0 lg:h-full lg:overflow-y-auto lg:pe-1">
          <CapturePanel
            activeImageSrc={activeImageSrc}
            activePresetId={activePresetId}
            payload={payload}
            fieldNote={fieldNote}
            onFieldNoteChange={setFieldNote}
            enableCodeExecution={enableCodeExecution}
            onEnableCodeExecutionChange={setEnableCodeExecution}
            isDigitizing={isDigitizing}
            onSelectPreset={handleSelectPreset}
            onUploadDataUrl={handleUploadDataUrl}
            onDigitizeLive={() => void handleDigitizeLive()}
          />
        </div>

        {/* Right Workbench: Stationary Accession Header + ScrollFade Protected Tab Body */}
        <main className="flex min-w-0 min-h-0 flex-1 flex-col gap-4">
          {/* Stationary Specimen Accession Banner */}
          <motion.div
            key={payload.accession_code}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="shrink-0 rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    dir="ltr"
                    className="font-mono text-caption-1-semibold text-text-tertiary"
                  >
                    <bdi>{payload.accession_code}</bdi>
                  </span>
                  <Chip
                    variant="caption"
                    color="soft"
                    title={payload.motif_metadata.provenance_region}
                    className="inline-block max-w-64 truncate align-middle sm:max-w-md xl:max-w-2xl"
                  >
                    {payload.motif_metadata.provenance_region}
                  </Chip>
                  <Chip variant="caption" color="cyan">
                    Symmetry {payload.geometry_descriptor.symmetry_group}
                  </Chip>
                </div>
                <h2 className="text-title-1-medium text-text-primary">
                  {payload.motif_metadata.specimen_title}
                </h2>
                <p className="text-body-regular text-text-secondary">
                  {payload.motif_metadata.identified_style} ·{" "}
                  {payload.motif_metadata.historical_era}
                </p>
              </div>

              {/* Quick Swatch Strip + 1-Click 3D Relief Studio Launcher */}
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-2xl border border-separator-border bg-background-secondary-default px-3 py-2">
                  {payload.color_system.swatches.map((sw) => (
                    <div
                      key={sw.name}
                      title={`${sw.name}: ${sw.restored_hex}`}
                      style={{ backgroundColor: sw.restored_hex }}
                      className="size-6 rounded-full border border-separator-border"
                    />
                  ))}
                </div>

                <Button
                  variant={activeTab === "geometry" ? "primary" : "secondary"}
                  size="small"
                  leadingIcon={RiBox3Line}
                  onClick={() => setActiveTab("geometry")}
                >
                  3D Relief Studio
                </Button>
              </div>
            </div>

            {thinkingLabel && (
              <div className="mt-3 rounded-2xl border border-separator-border bg-background-secondary-default px-3.5 py-2.5">
                <AgentThinking variant="wave" label={thinkingLabel} />
              </div>
            )}
          </motion.div>

          {/* Tabs Navigation (Header kept outside vertical scroller) + ScrollFade Content Region */}
          <Tabs
            selectedKey={activeTab}
            onSelectionChange={(key) => setActiveTab(String(key))}
            className="flex min-h-0 flex-1 flex-col gap-4"
          >
            <div className="shrink-0 overflow-x-auto rounded-2xl border border-border-button-default bg-background-primary-default px-3 pt-1 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden">
              <TabList aria-label="Heritage digitization pipeline stages">
                <Tab id="dossier" icon={RiArchiveDrawerLine}>
                  1. Archivist Dossier & Taboo Gate
                </Tab>
                <Tab
                  id="palette"
                  icon={RiPaletteLine}
                  count={payload.color_system.swatches.length}
                >
                  2. HEX / OKLCH & Live UI Tokens
                </Tab>
                <Tab id="geometry" icon={RiBox3Line}>
                  3. 3D Relief Studio, Loupe & SVG
                </Tab>
                <Tab id="payload" icon={RiCodeBoxLine}>
                  4. SHAD JSON & Engine Prompts
                </Tab>
              </TabList>
            </div>

            <div className="relative min-h-0 flex-1">
              <div
                onScroll={scrollFade.onScroll}
                className="h-full overflow-y-auto pb-8 lg:pe-1"
              >
                <TabPanel id="dossier">
                  <DossierPanel payload={payload} />
                </TabPanel>
                <TabPanel id="palette">
                  <PaletteTokensPanel
                    payload={payload}
                    applyGlobalAccent={Boolean(globalAccentHex)}
                    onApplyGlobalAccentChange={(enabled, hex) =>
                      setGlobalAccentHex(enabled ? hex : null)
                    }
                    isRefining={isRefining}
                    onRefineTokens={(inst) => void handleRefineTokens(inst)}
                  />
                </TabPanel>
                <TabPanel id="geometry">
                  <GeometryStudio
                    activeImageSrc={activeImageSrc}
                    payload={payload}
                    isRestoring={isRestoring}
                    onRunKilnRestoration={() => void handleRunKilnRestoration()}
                  />
                </TabPanel>
                <TabPanel id="payload">
                  <PayloadExportPanel payload={payload} />
                </TabPanel>
              </div>
              <ScrollFade
                progress={scrollFade.progress}
                surfaceClassName="from-background-full"
              />
            </div>
          </Tabs>
        </main>
      </div>

      {/* Gemini API Key Configuration Modal */}
      <Modal isOpen={keyModalOpen} onOpenChange={setKeyModalOpen} size="sm">
        {({ close }) => (
          <>
            <ModalHeader
              title="Gemini 4 API Configuration"
              description={
                serverKeyConfigured
                  ? "A server-side GEMINI_API_KEY is active. You may optionally override it for this browser session."
                  : "Enter a Google AI Studio API key to enable live Gemini 4 Vision, gemini-decision-1, and gemini-nano-banana-2.1 synthesis."
              }
            />
            <ModalBody>
              <form
                id="shad-key-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveApiKey(close);
                }}
                className="flex flex-col gap-3"
              >
                <Input
                  label="Gemini API Key"
                  type="password"
                  placeholder="AIzaSy..."
                  inputDir="ltr"
                  value={draftApiKey}
                  onChange={setDraftApiKey}
                  leadingIcon={RiKey2Line}
                  hint="Stored only in your browser's localStorage and sent via x-gemini-api-key over HTTPS."
                />
              </form>
            </ModalBody>
            <ModalFooter>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button type="submit" form="shad-key-form">
                Save Key
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>

      {/* ⌘K Command Palette */}
      <CommandPalette
        isOpen={paletteOpen}
        onOpenChange={setPaletteOpen}
        onAction={(key) => {
          const action = String(key);
          const preset = STRAITS_SPECIMEN_PRESETS.find(
            (p) => `preset:${p.id}` === action,
          );
          if (preset) {
            handleSelectPreset(preset);
            setPaletteOpen(false);
            return;
          }
          if (action.startsWith("font:")) {
            const nextScale = action.slice(5) as FontScale;
            applyFontScale(nextScale);
            setPaletteOpen(false);
            return;
          }
          if (action === "view:3d") {
            setActiveTab("geometry");
            setPaletteOpen(false);
          } else if (action === "run:digitize") {
            setPaletteOpen(false);
            void handleDigitizeLive();
          } else if (action === "run:restore") {
            setActiveTab("geometry");
            setPaletteOpen(false);
            void handleRunKilnRestoration();
          } else if (action === "copy:tw4") {
            void navigator.clipboard.writeText(
              payload.color_system.tailwind_v4_theme_css,
            );
            toast.success("Tailwind v4 @theme copied");
            setPaletteOpen(false);
          } else if (action === "copy:json") {
            void navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
            toast.success("SHAD JSON payload copied");
            setPaletteOpen(false);
          } else if (action === "copy:bpy") {
            void navigator.clipboard.writeText(buildBlenderBpyScript(payload));
            toast.success("Blender 4.x bpy script copied");
            setPaletteOpen(false);
          } else if (action === "open:key") {
            setPaletteOpen(false);
            setKeyModalOpen(true);
          }
        }}
      >
        <CommandPaletteSection title="Gemini 4 Frontier Quartet & 3D Studio">
          <CommandPaletteItem id="view:3d" icon={RiBox3Line}>
            Open 3D Architectural Glaze & Relief Studio
          </CommandPaletteItem>
          <CommandPaletteItem id="run:digitize" icon={RiScan2Line}>
            Digitize Active Specimen via Gemini 4 + Decision Gate
          </CommandPaletteItem>
          <CommandPaletteItem id="run:restore" icon={RiSparklingLine}>
            Synthesize 1K Kiln Restoration (gemini-nano-banana-2.1)
          </CommandPaletteItem>
          <CommandPaletteItem id="open:key" icon={RiKey2Line}>
            Configure Gemini API Key
          </CommandPaletteItem>
        </CommandPaletteSection>

        <CommandPaletteSection title="Straits Reference Specimens">
          {STRAITS_SPECIMEN_PRESETS.map((preset) => (
            <CommandPaletteItem
              key={preset.id}
              id={`preset:${preset.id}`}
              icon={RiArchiveDrawerLine}
            >
              {preset.short_label} ({preset.settlement})
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>

        <CommandPaletteSection title="Text Size & Accessibility (A/a)">
          {FONT_SCALE_OPTIONS.map((opt) => (
            <CommandPaletteItem
              key={opt.id}
              id={`font:${opt.id}`}
              icon={RiFontSize2}
            >
              {opt.label} — {opt.glyph}
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>

        <CommandPaletteSection title="Developer Exports">
          <CommandPaletteItem id="copy:tw4" icon={RiFileCopyLine}>
            Copy Tailwind CSS v4 @theme Tokens
          </CommandPaletteItem>
          <CommandPaletteItem id="copy:bpy" icon={RiBox3Line}>
            Copy Blender 4.x Python (bpy) Script
          </CommandPaletteItem>
          <CommandPaletteItem id="copy:json" icon={RiCodeBoxLine}>
            Copy Structured SHAD JSON Payload
          </CommandPaletteItem>
        </CommandPaletteSection>
      </CommandPalette>
    </div>
  );
}
