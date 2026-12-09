"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiCameraLine,
  RiMapPin2Line,
  RiRefreshLine,
  RiScan2Line,
} from "@remixicon/react";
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
    <aside className="flex w-full flex-col gap-4">
      {/* Primary Hero Moment: Optical Sample Plate + Field Intake */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-headline-medium text-text-primary">
            Optical sample plate
          </h2>
          <span
            dir="ltr"
            className="font-mono text-caption-1-medium text-text-tertiary"
          >
            <bdi>{payload.accession_code}</bdi>
          </span>
        </div>

        {/* Physical coordinate specimen frame */}
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default">
          <img
            src={activeImageSrc}
            alt={payload.motif_metadata.specimen_title}
            className="size-full object-cover"
          />

          {/* Spatial Damage Bounding Boxes */}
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
                  className="pointer-events-none absolute overflow-hidden rounded-md border border-dashed border-border-error-default bg-background-primary-default/20"
                >
                  <span className="block max-w-full truncate rounded-br-md bg-background-primary-default/95 px-1.5 py-0.5 text-caption-2-medium text-text-error-primary">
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
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <div className="flex h-6 items-center gap-1 rounded-full border border-border-button-default bg-background-primary-default ps-1.5 pe-2 shadow-xs">
                  <span
                    style={{ backgroundColor: swatch.restored_hex }}
                    className="size-3 shrink-0 rounded-full border border-separator-border"
                  />
                  <span
                    dir="ltr"
                    className="font-mono text-caption-2-semibold text-text-primary tabular-nums"
                  >
                    {idx + 1}
                  </span>
                </div>
              </div>
            ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Switch
            size="sm"
            isSelected={showSamplePins}
            onChange={setShowSamplePins}
          >
            Pins ({payload.color_system.swatches.length})
          </Switch>
          <Switch
            size="sm"
            isSelected={showDamageBoxes}
            onChange={setShowDamageBoxes}
          >
            Masks ({payload.damage_regions.length})
          </Switch>
        </div>

        <Meter
          label="Surface preservation"
          value={payload.motif_metadata.preservation_score}
          valueLabel={`${payload.motif_metadata.preservation_score} / 100`}
          tone={preservationTone}
          description={payload.motif_metadata.weathering_diagnosis}
        />

        {/* Field Intake Controls */}
        <div className="flex flex-col gap-3 border-t border-separator-border pt-4">
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="small"
              leadingIcon={isDigitizing ? RiRefreshLine : RiScan2Line}
              disabled={isDigitizing}
              onClick={onDigitizeLive}
              className="flex-1"
            >
              {isDigitizing ? "Digitizing..." : "Digitize specimen"}
            </Button>
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiCameraLine}
              onClick={() => setCameraOpen(true)}
            >
              Camera
            </Button>
          </div>

          <FileUpload
            allowedExtensions={["jpg", "jpeg", "png", "webp"]}
            maxBytes={10 * 1024 * 1024}
            onUploadComplete={handleFileComplete}
          />

          <Input
            label="Field provenance note"
            placeholder="Armenian St. dado wall, Penang"
            value={fieldNote}
            onChange={onFieldNoteChange}
            leadingIcon={RiMapPin2Line}
          />

          <div className="flex items-center justify-between pt-1">
            <span className="text-body-2-regular text-text-secondary">
              Python pixel colorimetry
            </span>
            <Switch
              size="sm"
              isSelected={enableCodeExecution}
              onChange={onEnableCodeExecutionChange}
              aria-label="Enable sandbox Python pixel colorimetry"
            />
          </div>
        </div>
      </section>

      {/* Straits Reference Vault */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-headline-medium text-text-primary">
            Reference vault
          </h3>
          <span
            dir="ltr"
            className="font-mono text-caption-1-medium text-text-tertiary tabular-nums"
          >
            {STRAITS_SPECIMEN_PRESETS.length} specimens
          </span>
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
                  "flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-start transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  selected
                    ? "border-accent-500 bg-background-secondary-default"
                    : "border-border-button-default bg-background-primary-default hover:bg-background-secondary-hover active:bg-background-primary-active",
                )}
              >
                <img
                  src={preset.specimen_image_svg_data_url}
                  alt=""
                  className="size-11 shrink-0 rounded-lg border border-separator-border object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-body-2-medium text-text-primary">
                      {preset.short_label}
                    </span>
                    <span
                      dir="ltr"
                      className={cx(
                        "shrink-0 font-mono text-caption-2-medium",
                        preset.taboo_flag
                          ? "text-text-error-primary"
                          : "text-text-tertiary",
                      )}
                    >
                      {preset.taboo_flag ? "Restricted" : preset.year_badge}
                    </span>
                  </div>
                  <span className="truncate text-caption-1-regular text-text-secondary">
                    {preset.settlement} ·{" "}
                    <bdi dir="ltr">
                      {preset.payload.geometry_descriptor.symmetry_group}
                    </bdi>
                  </span>
                  <div className="mt-1 flex items-center gap-1">
                    {preset.payload.color_system.swatches.map((sw) => (
                      <span
                        key={sw.name}
                        style={{ backgroundColor: sw.restored_hex }}
                        className="size-2.5 rounded-full border border-separator-border"
                      />
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live WebRTC Camera Modal */}
      <Modal isOpen={cameraOpen} onOpenChange={setCameraOpen} size="md">
        {({ close }) => (
          <>
            <ModalHeader
              title="Field tile capture"
              description="Align a physical ceramic tile or Batik swatch squarely inside the orthographic guide."
            />
            <ModalBody>
              <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border-button-default bg-background-tertiary-default">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="size-full object-cover"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-6 rounded-lg border border-dashed border-border-button-default"
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background-secondary-default">
                    <span className="text-body-medium text-text-secondary">
                      Initializing camera...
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
                Capture frame
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </aside>
  );
}
