"use client";

import { useMemo, useState } from "react";
import { FileCode2 } from "lucide-react";
import {
  RiBox3Line,
  RiCheckLine,
  RiCodeBoxLine,
  RiDownload2Line,
  RiFileCopyLine,
  RiLayout4Line,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { buildBlenderBpyScript } from "@/lib/blender-exporter";
import type { SHADAssetPayload } from "@/lib/types";

export interface PayloadExportPanelProps {
  payload: SHADAssetPayload;
}

export function PayloadExportPanel({ payload }: PayloadExportPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const exportablePayload = useMemo(() => {
    const { restored_texture_data_url, ...clean } = payload;
    void restored_texture_data_url;
    return JSON.stringify(clean, null, 2);
  }, [payload]);

  const blenderBpyScript = useMemo(
    () => buildBlenderBpyScript(payload),
    [payload],
  );

  const copyText = async (key: string, text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`${label} copied`, {
      description: "Ready to paste into your UI or 3D workflow.",
    });
    window.setTimeout(
      () => setCopiedKey((prev) => (prev === key ? null : prev)),
      1600,
    );
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportablePayload], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.accession_code.toLowerCase()}.shad.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("SHAD asset bundle downloaded", {
      description: `${payload.accession_code.toLowerCase()}.shad.json saved.`,
    });
  };

  const handleDownloadBlenderPy = () => {
    const blob = new Blob([blenderBpyScript], {
      type: "text/x-python;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${payload.accession_code.toLowerCase()}_blender.py`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Blender bpy script downloaded", {
      description: `${payload.accession_code.toLowerCase()}_blender.py saved.`,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Generative Prompt Cards for UI Engines & 3D PBR Tools */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-3.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RiLayout4Line
                className="size-4 text-foreground-icon-secondary"
                aria-hidden
              />
              <h3 className="text-headline-medium text-text-primary">
                Modern UI Engine Replication Prompt
              </h3>
            </div>
            <Button
              variant="secondary"
              size="small"
              leadingIcon={copiedKey === "ui" ? RiCheckLine : RiFileCopyLine}
              onClick={() =>
                void copyText(
                  "ui",
                  payload.generative_framework.ui_engine_prompt,
                  "UI engine prompt",
                )
              }
            >
              {copiedKey === "ui" ? "Copied" : "Copy Prompt"}
            </Button>
          </div>
          <pre
            dir="ltr"
            className="whitespace-pre-wrap rounded-2xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
          >
            {payload.generative_framework.ui_engine_prompt}
          </pre>
        </div>

        <div className="flex flex-col justify-between gap-3.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RiBox3Line
                className="size-4 text-foreground-icon-secondary"
                aria-hidden
              />
              <h3 className="text-headline-medium text-text-primary">
                Generative 3D / Blender PBR Prompt
              </h3>
            </div>
            <Button
              variant="secondary"
              size="small"
              leadingIcon={copiedKey === "3d" ? RiCheckLine : RiFileCopyLine}
              onClick={() =>
                void copyText(
                  "3d",
                  payload.generative_framework.three_d_material_prompt,
                  "3D PBR prompt",
                )
              }
            >
              {copiedKey === "3d" ? "Copied" : "Copy Prompt"}
            </Button>
          </div>
          <pre
            dir="ltr"
            className="whitespace-pre-wrap rounded-2xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
          >
            {payload.generative_framework.three_d_material_prompt}
          </pre>
        </div>
      </section>

      {/* Quick Blender 4.x bpy Export Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl border border-separator-border bg-background-secondary-default">
            <FileCode2
              className="size-4 text-foreground-icon-primary"
              aria-hidden
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-headline-medium text-text-primary">
                Blender 4.x Procedural Node-Graph Script
              </h3>
              <Chip variant="caption" color="orange">
                bpy Python
              </Chip>
            </div>
            <p className="text-caption-1-medium text-text-secondary">
              Builds Principled BSDF v2 glaze/cloth material + 200mm shophouse tile geometry directly inside Blender.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="small"
            leadingIcon={copiedKey === "bpy" ? RiCheckLine : RiFileCopyLine}
            onClick={() =>
              void copyText("bpy", blenderBpyScript, "Blender bpy script")
            }
          >
            {copiedKey === "bpy" ? "Copied" : "Copy bpy"}
          </Button>
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiDownload2Line}
            onClick={handleDownloadBlenderPy}
          >
            Download _blender.py
          </Button>
        </div>
      </section>

      {/* Structured Framework Field Breakdown */}
      <section className="grid gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5 md:grid-cols-2">
        {(
          [
            ["Layout & Symmetry", payload.generative_framework.layout],
            ["Core Motifs", payload.generative_framework.motifs],
            ["Physical Technique", payload.generative_framework.technique],
            ["Cultural Guardrails & Constraints", payload.generative_framework.constraints],
          ] as const
        ).map(([title, body]) => (
          <div
            key={title}
            className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5"
          >
            <span className="text-caption-1-semibold text-text-secondary">
              {title}
            </span>
            <p className="text-body-2-regular text-text-primary">{body}</p>
          </div>
        ))}
      </section>

      {/* Complete Structured SHAD JSON Payload */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <RiCodeBoxLine
              className="size-4 text-foreground-icon-secondary"
              aria-hidden
            />
            <h3 className="text-headline-medium text-text-primary">
              Structured SHAD JSON Payload
            </h3>
            <Chip variant="caption" color="soft">
              Schema v1.0
            </Chip>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={copiedKey === "json" ? RiCheckLine : RiFileCopyLine}
              onClick={() =>
                void copyText("json", exportablePayload, "SHAD JSON payload")
              }
            >
              {copiedKey === "json" ? "Copied" : "Copy JSON"}
            </Button>
            <Button
              size="small"
              leadingIcon={RiDownload2Line}
              onClick={handleDownloadJson}
            >
              Download .shad.json
            </Button>
          </div>
        </div>

        <pre
          dir="ltr"
          className="max-h-96 overflow-auto rounded-2xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
        >
          <code>{exportablePayload}</code>
        </pre>
      </section>
    </div>
  );
}
