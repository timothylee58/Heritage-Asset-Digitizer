"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiCameraLensFill,
  RiCameraLine,
  RiFocus2Line,
  RiMapPin2Line,
  RiRefreshLine,
  RiScan2Line,
  RiShieldCheckLine,
  RiTerminalBoxLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { FileUpload } from "@/components/base/file-upload/file-upload";
import { Input } from "@/components/base/input/input";
import { Meter } from "@/components/base/meter/meter";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { STRAITS_SPECIMEN_PRESETS } from "@/lib/presets";
import type { HeritageSpecimenPreset, SHADAssetPayload } from "@/lib/types";
import { cx } from "@/utils/cx";

export interface CapturePanelProps {
  activeImageSrc: string;
  activePresetId: string | null;
  payload: SHADAssetPayload;
  fieldNote: string;
  onFieldNoteChange: (value: string) => void;
  enableCodeExecution: boolean;
  onEnableCodeExecutionChange: (value: boolean) => void;
  isDigitizing: boolean;
  onSelectPreset: (preset: HeritageSpecimenPreset) => void;
  onUploadDataUrl: (dataUrl: string, fileName: string) => void;
  onDigitizeLive: () => void;
}

/**
 * Custom architectural optical-aperture Camera Logo mark anchoring the Left Rail.
 */
function LeftRailCameraLogo() {
  return (
    <div
      aria-hidden
      className="relative flex size-11 shrink-0 items-center justify-center rounded-2xl border border-border-button-default bg-background-secondary-default"
    >
      <svg
        viewBox="0 0 36 36"
        className="size-8 text-foreground-icon-primary"
        fill="none"
      >
        <rect
          x="3"
          y="7"
          width="30"
          height="22"
          rx="5"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M12 7L14.2 4H21.8L24 7"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="18" r="7" stroke="currentColor" strokeWidth="2" />
        <circle cx="18" cy="18" r="2.8" fill="currentColor" />
        <circle cx="28" cy="11.5" r="1.4" fill="currentColor" />
      </svg>
      <span className="absolute -end-1 -bottom-1 flex size-4 items-center justify-center rounded-full border border-border-button-default bg-background-primary-default">
        <RiCameraLensFill className="size-2.5 text-accent-600" />
      </span>
    </div>
  );
}

export function CapturePanel({
  activeImageSrc,
  activePresetId,
  payload,
  fieldNote,
  onFieldNoteChange,
  enableCodeExecution,
  onEnableCodeExecutionChange,
  isDigitizing,
  onSelectPreset,
  onUploadDataUrl,
  onDigitizeLive,
}: CapturePanelProps) {
  const [showSamplePins, setShowSamplePins] = useState(true);
  const [showDamageBoxes, setShowDamageBoxes] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (!cameraOpen) {
      stopCamera();
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1080 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
        setCameraReady(true);
      })
      .catch(() => {
        toast.error("Camera unavailable", {
          description: "Grant browser camera permission or drop a tile photo directly.",
        });
        setCameraOpen(false);
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraOpen, stopCamera]);

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - side) / 2;
    const sy = (video.videoHeight - side) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, sx, sy, side, side, 0, 0, 960, 960);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    onUploadDataUrl(dataUrl, "field-camera-tile.jpg");
    setCameraOpen(false);
    toast.success("Field frame captured", {
      description: "Ready for Gemini 4 Vision digitization.",
    });
  };

  const handleFileComplete = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onUploadDataUrl(reader.result, file.name);
        toast.success("Specimen plate loaded", {
          description: `${file.name} staged for Gemini 4 archival analysis.`,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const preservationTone =
    payload.motif_metadata.preservation_score >= 75
      ? "success"
      : payload.motif_metadata.preservation_score >= 55
        ? "warning"
        : "error";

  return (
    <aside className="flex w-full shrink-0 flex-col gap-5 lg:w-[380px] xl:w-[404px]">
      {/* Left Rail Camera Logo Header Card */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex items-center gap-3.5">
          <LeftRailCameraLogo />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-title-3-semibold text-text-primary">
                Optical Specimen Intake
              </h2>
              <Chip variant="caption" color="soft">
                Field Lens
              </Chip>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Snap a weathered shophouse tile or drop a Batik photograph.
            </p>
          </div>
        </div>

        <FileUpload
          allowedExtensions={["jpg", "jpeg", "png", "webp"]}
          maxBytes={10 * 1024 * 1024}
          onUploadComplete={handleFileComplete}
        />

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiCameraLine}
            onClick={() => setCameraOpen(true)}
            className="flex-1"
          >
            Open Live Camera
          </Button>
          <Button
            variant="primary"
            size="small"
            leadingIcon={isDigitizing ? RiRefreshLine : RiScan2Line}
            disabled={isDigitizing}
            onClick={onDigitizeLive}
            className="flex-1"
          >
            {isDigitizing ? "Digitizing..." : "Digitize via Gemini 4"}
          </Button>
        </div>

        <Input
          label="Field Provenance Note"
          placeholder="e.g., Armenian St. five-foot way dado, Penang"
          value={fieldNote}
          onChange={onFieldNoteChange}
          leadingIcon={RiMapPin2Line}
        />

        <div className="flex items-center justify-between rounded-xl border border-separator-border bg-background-secondary-default px-3 py-2.5">
          <div className="flex items-center gap-2">
            <RiTerminalBoxLine
              className="size-4 shrink-0 text-foreground-icon-secondary"
              aria-hidden
            />
            <span className="text-body-2-medium text-text-primary">
              Sandbox Python Colorimetry
            </span>
          </div>
          <Switch
            size="sm"
            isSelected={enableCodeExecution}
            onChange={onEnableCodeExecutionChange}
            aria-label="Enable Gemini 4 sandbox Python pixel colorimetry"
          />
        </div>
      </section>

      {/* Optical Sample Plate & Spatial Damage Inspector */}
      <section className="flex flex-col gap-3.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RiFocus2Line
              className="size-4 text-foreground-icon-secondary"
              aria-hidden
            />
            <h3 className="text-headline-medium text-text-primary">
              Optical Sample Plate
            </h3>
          </div>
          <span dir="ltr" className="font-mono text-caption-1-medium text-text-tertiary">
            <bdi>{payload.accession_code}</bdi>
          </span>
        </div>

        {/* Physical coordinate specimen frame */}
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default">
          <img
            src={activeImageSrc}
            alt={payload.motif_metadata.specimen_title}
            className="size-full object-cover"
          />

          {/* Spatial Damage Bounding Boxes (Frontier Quartet #1) */}
          {showDamageBoxes &&
            payload.damage_regions.map((dmg, idx) => {
              const [ymin, xmin, ymax, xmax] = dmg.box_2d;
              const top = `${(ymin / 1000) * 100}%`;
              const left = `${(xmin / 1000) * 100}%`;
              const height = `${Math.max(6, ((ymax - ymin) / 1000) * 100)}%`;
              const width = `${Math.max(6, ((xmax - xmin) / 1000) * 100)}%`;

              return (
                <div
                  key={`${dmg.label}-${idx}`}
                  style={{ top, left, width, height }}
                  title={`${dmg.label}: ${dmg.restoration_strategy}`}
                  className="pointer-events-none absolute rounded-md border-2 border-dashed border-border-error-default bg-background-primary-default/25"
                >
                  <span className="inline-block rounded-br-md bg-background-primary-default px-1.5 py-0.5 text-caption-2-medium text-text-error-primary">
                    {dmg.label}
                  </span>
                </div>
              );
            })}

          {/* Numbered Optical Pigment Sampling Pins */}
          {showSamplePins &&
            payload.color_system.swatches.map((swatch, idx) => (
              <div
                key={`${swatch.name}-${idx}`}
                style={{
                  left: `${swatch.sample_point.x * 100}%`,
                  top: `${swatch.sample_point.y * 100}%`,
                }}
                title={`${swatch.name} — Restored ${swatch.restored_hex}`}
                className=" absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div className="flex size-6 items-center justify-center rounded-full border-2 border-border-button-default bg-background-primary-default shadow-xs">
                  <span
                    style={{ backgroundColor: swatch.restored_hex }}
                    className="flex size-4 items-center justify-center rounded-full text-caption-2-medium text-text-white"
                  >
                    {idx + 1}
                  </span>
                </div>
              </div>
            ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Switch
            size="sm"
            isSelected={showSamplePins}
            onChange={setShowSamplePins}
          >
            Pigment Pins ({payload.color_system.swatches.length})
          </Switch>
          <Switch
            size="sm"
            isSelected={showDamageBoxes}
            onChange={setShowDamageBoxes}
          >
            Damage Masks ({payload.damage_regions.length})
          </Switch>
        </div>

        <Meter
          label="Physical Surface Preservation"
          value={payload.motif_metadata.preservation_score}
          valueLabel={`${payload.motif_metadata.preservation_score} / 100`}
          tone={preservationTone}
          description={payload.motif_metadata.weathering_diagnosis}
        />
      </section>

      {/* Straits Reference Specimens (Instant Judge Presets) */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-headline-medium text-text-primary">
            Straits Reference Vault
          </h3>
          <Chip variant="caption" color="neutral">
            {STRAITS_SPECIMEN_PRESETS.length} Specimens
          </Chip>
        </div>

        <div className="flex flex-col gap-2">
          {STRAITS_SPECIMEN_PRESETS.map((preset) => {
            const selected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={cx(
                  "flex w-full items-center gap-3 rounded-2xl border p-2.5 text-start transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  selected
                    ? "border-accent-500 bg-background-secondary-default"
                    : "border-border-button-default bg-background-primary-default hover:bg-background-secondary-hover active:bg-background-primary-active",
                )}
              >
                <img
                  src={preset.specimen_image_svg_data_url}
                  alt=""
                  className="size-12 shrink-0 rounded-xl border border-separator-border object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-body-medium text-text-primary">
                      {preset.short_label}
                    </span>
                    {preset.taboo_flag ? (
                      <Chip variant="caption" color="rose">
                        Taboo Gate
                      </Chip>
                    ) : (
                      <Chip variant="caption" color="soft">
                        {preset.year_badge}
                      </Chip>
                    )}
                  </div>
                  <span className="truncate text-caption-1-medium text-text-secondary">
                    {preset.settlement} · {preset.payload.geometry_descriptor.symmetry_group}
                  </span>
                  <div className="mt-1 flex items-center gap-1">
                    {preset.payload.color_system.swatches.map((sw) => (
                      <span
                        key={sw.name}
                        style={{ backgroundColor: sw.restored_hex }}
                        className="size-3 rounded-full border border-separator-border"
                      />
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-background-secondary-default px-3 py-2">
          <RiShieldCheckLine
            className="size-4 shrink-0 text-foreground-icon-secondary"
            aria-hidden
          />
          <p className="text-caption-1-medium text-text-secondary">
            Click any specimen to inspect immediately, or run live Gemini 4 analysis on it.
          </p>
        </div>
      </section>

      {/* Live WebRTC Camera Modal */}
      <Modal isOpen={cameraOpen} onOpenChange={setCameraOpen} size="md">
        {({ close }) => (
          <>
            <ModalHeader
              title="Field Shophouse Tile Capture"
              description="Align a physical ceramic tile or Batik swatch squarely inside the orthographic guide."
            />
            <ModalBody>
              <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border-button-default bg-background-tertiary-default">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="size-full object-cover"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-6 rounded-xl border border-dashed border-border-button-default"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background-secondary-default">
                    <span className="text-body-medium text-text-secondary">
                      Initializing camera lens...
                    </span>
                  </div>
                )}
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button
                leadingIcon={RiCameraLine}
                disabled={!cameraReady}
                onClick={handleCaptureFrame}
              >
                Snap Orthographic Frame
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </aside>
  );
}
