"use client";

import { useMemo, useState } from "react";
import {
  RiCheckLine,
  RiDownload2Line,
  RiFileCopyLine,
} from "@remixicon/react";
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
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-headline-medium text-text-primary">
              UI replication prompt
            </h3>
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
              {copiedKey === "ui" ? "Copied" : "Copy"}
            </Button>
          </div>
          <pre
            dir="ltr"
            className="whitespace-pre-wrap rounded-xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
          >
            {payload.generative_framework.ui_engine_prompt}
          </pre>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-headline-medium text-text-primary">
              3D PBR material prompt
            </h3>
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
              {copiedKey === "3d" ? "Copied" : "Copy"}
            </Button>
          </div>
          <pre
            dir="ltr"
            className="whitespace-pre-wrap rounded-xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
          >
            {payload.generative_framework.three_d_material_prompt}
          </pre>
        </div>
      </section>

      {/* Generative Framework Specifications + Blender 4.x Export */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline gap-2">
              <h3 className="text-headline-medium text-text-primary">
                Generative specifications & Blender script
              </h3>
              <span
                dir="ltr"
                className="font-mono text-caption-1-medium text-text-tertiary"
              >
                bpy · 200 mm slab
              </span>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Structural motif rules and procedural Principled BSDF v2 node graph
            </p>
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
              Download .py
            </Button>
          </div>
        </div>

        <div className="grid gap-4 border-t border-separator-border pt-4 md:grid-cols-2">
          {(
            [
              ["Layout & symmetry", payload.generative_framework.layout],
              ["Core motifs", payload.generative_framework.motifs],
              ["Physical technique", payload.generative_framework.technique],
              [
                "Cultural guardrails",
                payload.generative_framework.constraints,
              ],
            ] as const
          ).map(([title, body]) => (
            <div key={title} className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                {title}
              </span>
              <p className="text-body-2-regular text-text-primary">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Complete Structured SHAD JSON Payload */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <h3 className="text-headline-medium text-text-primary">
              Structured SHAD JSON
            </h3>
            <span
              dir="ltr"
              className="font-mono text-caption-1-medium text-text-tertiary"
            >
              schema v1.0
            </span>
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
          className="max-h-96 overflow-auto rounded-xl border border-separator-border bg-background-secondary-default p-4 font-mono text-caption-1-medium text-text-primary"
        >
          <code>{exportablePayload}</code>
        </pre>
      </section>
    </div>
  );
}
