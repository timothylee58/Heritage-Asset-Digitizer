"use client";

import { Accordion, AccordionItem } from "@/components/base/accordion/accordion";
import { Chip } from "@/components/base/badges/chip";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import type { SHADAssetPayload } from "@/lib/types";

export interface DossierPanelProps {
  payload: SHADAssetPayload;
}

const ROLE_LABELS: Record<string, string> = {
  central_medallion: "Central medallion",
  corner_spandrel: "Corner spandrel",
  border_frieze: "Border frieze",
  background_isen: "Background isen",
  diagonal_band: "Diagonal band",
};

const CLEARANCE_CHIP: Record<
  SHADAssetPayload["cultural_decisions"]["cultural_usage_clearance"]["choice"],
  { label: string; color: "lime" | "blue" | "rose" | "yellow" }
> = {
  festive_auspicious: { label: "Cleared · Commercial & festive", color: "lime" },
  everyday_architectural: { label: "Cleared · Architectural", color: "blue" },
  ancestral_mourning_taboo: { label: "Restricted · Mourning motif", color: "rose" },
  royal_court_larangan: { label: "Restricted · Royal larangan", color: "yellow" },
};

export function DossierPanel({ payload }: DossierPanelProps) {
  const {
    motif_metadata,
    cultural_decisions,
    sandbox_telemetry,
    geometry_descriptor,
  } = payload;

  const clearanceMeta =
    CLEARANCE_CHIP[cultural_decisions.cultural_usage_clearance.choice] ??
    CLEARANCE_CHIP.everyday_architectural;

  const isTaboo =
    cultural_decisions.cultural_usage_clearance.choice ===
      "ancestral_mourning_taboo" ||
    cultural_decisions.cultural_usage_clearance.choice ===
      "royal_court_larangan";

  const provenancePct = Math.round(
    cultural_decisions.straits_authenticity.probability * 100,
  );
  const protocolPct = Math.round(
    cultural_decisions.cultural_usage_clearance.confidence * 100,
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Unified Archival Provenance & Cultural Clearance Ledger (Asymmetric 7:5 split) */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="text-headline-medium text-text-primary">
              Cultural clearance & archival provenance
            </h3>
            <p
              className={
                isTaboo
                  ? "text-body-2-medium text-text-error-primary"
                  : "text-body-2-regular text-text-secondary"
              }
            >
              {cultural_decisions.cultural_usage_clearance.advisory}
            </p>
          </div>
          <Chip variant="caption" color={clearanceMeta.color}>
            {clearanceMeta.label}
          </Chip>
        </div>

        <div className="grid gap-4 border-t border-separator-border pt-4 lg:grid-cols-12">
          {/* Left 7 cols: Archival Provenance Metadata */}
          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
            <div className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                Historical era
              </span>
              <span className="text-body-2-medium text-text-primary">
                {motif_metadata.historical_era}
              </span>
              <span className="text-caption-1-regular text-text-secondary">
                {motif_metadata.identified_style}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                Kiln or workshop
              </span>
              <span className="text-body-2-medium text-text-primary">
                {motif_metadata.provenance_region}
              </span>
              <span className="text-caption-1-regular text-text-secondary">
                {motif_metadata.kiln_or_workshop}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-tertiary">
                Symmetry & relief
              </span>
              <span
                dir="ltr"
                className="font-mono text-body-2-medium text-text-primary tabular-nums"
              >
                {geometry_descriptor.symmetry_group} ·{" "}
                {geometry_descriptor.relief_depth_mm} mm
              </span>
              <span className="text-caption-1-regular text-text-secondary">
                {payload.generative_framework.technique}
              </span>
            </div>
          </div>

          {/* Right 5 cols: Compact Calibrated Figures */}
          <div className="grid grid-cols-3 gap-3 self-start rounded-xl border border-separator-border bg-background-secondary-default p-4 lg:col-span-5">
            <div className="flex flex-col gap-1">
              <span className="text-caption-1-regular text-text-secondary">
                Provenance
              </span>
              <span
                dir="ltr"
                className="text-title-3-semibold text-text-primary tabular-nums"
              >
                {provenancePct}%
              </span>
            </div>

            <div className="flex flex-col gap-1 border-s border-separator-border ps-3">
              <span className="text-caption-1-regular text-text-secondary">
                Protocol
              </span>
              <span
                dir="ltr"
                className="text-title-3-semibold text-text-primary tabular-nums"
              >
                {protocolPct}%
              </span>
            </div>

            <div className="flex flex-col gap-1 border-s border-separator-border ps-3">
              <span className="text-caption-1-regular text-text-secondary">
                UI contrast
              </span>
              <span
                dir="ltr"
                className="text-title-3-semibold text-text-primary tabular-nums"
              >
                {cultural_decisions.commercial_ui_suitability.score}/
                {cultural_decisions.commercial_ui_suitability.max_score}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Motif Iconography & Structural Symbolism Table */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-headline-medium text-text-primary">
            Motif elements & Straits terminology
          </h3>
          <p className="text-body-2-regular text-text-secondary">
            Detected visual motifs mapped to local archival terms and structural roles
          </p>
        </div>

        <Table aria-label="Detected motif symbolism">
          <TableHeader>
            <TableColumn id="element" isRowHeader>
              Motif element
            </TableColumn>
            <TableColumn id="term">Straits / Malay term</TableColumn>
            <TableColumn id="role">Structural role</TableColumn>
            <TableColumn id="meaning">Cultural meaning</TableColumn>
          </TableHeader>
          <TableBody>
            {motif_metadata.element_symbolism.map((item, idx) => (
              <TableRow key={`${item.element}-${idx}`} id={`motif-${idx}`}>
                <TableCell>
                  <span className="text-body-2-medium text-text-primary">
                    {item.element}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="text-body-2-medium text-text-secondary">
                    {item.local_term}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="text-body-2-regular text-text-secondary">
                    {ROLE_LABELS[item.geometric_role] ?? item.geometric_role}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="text-body-2-regular text-text-secondary">
                    {item.cultural_meaning}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      {/* Archivist Reasoning & Sandbox Python Colorimetry */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-headline-medium text-text-primary">
            Archivist reasoning & colorimetry
          </h3>
          <span
            dir="ltr"
            className="font-mono text-caption-1-medium text-text-tertiary tabular-nums"
          >
            <bdi>{sandbox_telemetry.model_used}</bdi>
            {sandbox_telemetry.duration_ms != null
              ? ` · ${sandbox_telemetry.duration_ms} ms`
              : ""}
          </span>
        </div>

        <Accordion defaultExpandedKeys={["thoughts"]} className="w-full">
          <AccordionItem
            id="thoughts"
            title={`Reasoning trace (${sandbox_telemetry.thought_summaries.length} steps)`}
          >
            <ol className="flex list-decimal flex-col gap-2 ps-5 text-body-2-regular text-text-secondary">
              {sandbox_telemetry.thought_summaries.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </AccordionItem>

          {sandbox_telemetry.executed_python && (
            <AccordionItem
              id="python"
              title="Python pixel de-weathering verification"
            >
              <div className="flex flex-col gap-2">
                <pre
                  dir="ltr"
                  className="overflow-x-auto rounded-xl border border-separator-border bg-background-secondary-default p-3 font-mono text-caption-1-medium text-text-primary"
                >
                  <code>{sandbox_telemetry.executed_python}</code>
                </pre>
                {sandbox_telemetry.execution_stdout && (
                  <div className="flex items-center gap-2 rounded-xl bg-background-secondary-default px-3 py-2">
                    <span className="text-caption-1-semibold text-text-secondary">
                      Output
                    </span>
                    <code
                      dir="ltr"
                      className="font-mono text-caption-1-medium text-text-primary"
                    >
                      {sandbox_telemetry.execution_stdout}
                    </code>
                  </div>
                )}
              </div>
            </AccordionItem>
          )}
        </Accordion>
      </section>
    </div>
  );
}
