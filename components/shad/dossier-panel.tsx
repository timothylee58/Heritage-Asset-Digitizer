"use client";

import {
  RiAlertLine,
  RiBankLine,
  RiCheckboxCircleLine,
  RiCodeSSlashLine,
  RiCompass3Line,
  RiHistoryLine,
  RiShieldFlashLine,
} from "@remixicon/react";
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
  central_medallion: "Central Medallion",
  corner_spandrel: "Corner Spandrel",
  border_frieze: "Border Frieze",
  background_isen: "Background Isen",
  diagonal_band: "Diagonal Band",
};

const CLEARANCE_CHIP: Record<
  SHADAssetPayload["cultural_decisions"]["cultural_usage_clearance"]["choice"],
  { label: string; color: "lime" | "blue" | "rose" | "yellow" }
> = {
  festive_auspicious: { label: "Cleared · Festive & Commercial", color: "lime" },
  everyday_architectural: { label: "Cleared · Architectural Chrome", color: "blue" },
  ancestral_mourning_taboo: { label: "Taboo · Ancestral Mourning", color: "rose" },
  royal_court_larangan: { label: "Restricted · Royal Larangan", color: "yellow" },
};

export function DossierPanel({ payload }: DossierPanelProps) {
  const { motif_metadata, cultural_decisions, sandbox_telemetry, geometry_descriptor } =
    payload;

  const clearanceMeta =
    CLEARANCE_CHIP[cultural_decisions.cultural_usage_clearance.choice] ??
    CLEARANCE_CHIP.everyday_architectural;

  const isTaboo =
    cultural_decisions.cultural_usage_clearance.choice === "ancestral_mourning_taboo" ||
    cultural_decisions.cultural_usage_clearance.choice === "royal_court_larangan";

  return (
    <div className="flex flex-col gap-5">
      {/* Frontier Quartet #2: Calibrated gemini-decision-1 Cultural Guardrail Gate */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isTaboo ? (
              <RiAlertLine className="size-5 text-foreground-icon-error" aria-hidden />
            ) : (
              <RiShieldFlashLine
                className="size-5 text-foreground-icon-primary"
                aria-hidden
              />
            )}
            <div>
              <h3 className="text-headline-medium text-text-primary">
                Cultural Authenticity & Taboo Gate
              </h3>
              <p className="text-caption-1-medium text-text-tertiary">
                Evaluated by <bdi dir="ltr">{cultural_decisions.evaluated_by}</bdi>
              </p>
            </div>
          </div>
          <Chip variant="bold" color={clearanceMeta.color}>
            {clearanceMeta.label}
          </Chip>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5">
            <span className="text-caption-1-medium text-text-secondary">
              Straits Provenance P(Yes)
            </span>
            <div className="flex items-baseline gap-2">
              <span
                dir="ltr"
                className="text-title-2-medium text-text-primary tabular-nums"
              >
                {(cultural_decisions.straits_authenticity.probability * 100).toFixed(1)}%
              </span>
              <span dir="ltr" className="text-caption-1-medium text-text-tertiary">
                conf {(cultural_decisions.straits_authenticity.confidence * 100).toFixed(0)}%
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5">
            <span className="text-caption-1-medium text-text-secondary">
              Ceremonial Protocol Confidence
            </span>
            <div className="flex items-baseline gap-2">
              <span
                dir="ltr"
                className="text-title-2-medium text-text-primary tabular-nums"
              >
                {(cultural_decisions.cultural_usage_clearance.confidence * 100).toFixed(1)}%
              </span>
              <span className="truncate text-caption-1-medium text-text-tertiary">
                closed-world choice
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-2xl border border-separator-border bg-background-secondary-default p-3.5">
            <span className="text-caption-1-medium text-text-secondary">
              UI Token Contrast Rubric
            </span>
            <div className="flex items-baseline gap-2">
              <span
                dir="ltr"
                className="text-title-2-medium text-text-primary tabular-nums"
              >
                {cultural_decisions.commercial_ui_suitability.score} /{" "}
                {cultural_decisions.commercial_ui_suitability.max_score}
              </span>
              <span dir="ltr" className="text-caption-1-medium text-text-tertiary">
                conf {(cultural_decisions.commercial_ui_suitability.confidence * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-separator-border bg-background-secondary-default px-3.5 py-3">
          {isTaboo ? (
            <RiAlertLine
              className="mt-0.5 size-4 shrink-0 text-foreground-icon-error"
              aria-hidden
            />
          ) : (
            <RiCheckboxCircleLine
              className="mt-0.5 size-4 shrink-0 text-foreground-icon-secondary"
              aria-hidden
            />
          )}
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
      </section>

      {/* Archival Provenance & Kiln Ledger */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center gap-2 text-text-secondary">
            <RiHistoryLine className="size-4 text-foreground-icon-tertiary" aria-hidden />
            <span className="text-caption-1-semibold">Historical Era</span>
          </div>
          <p className="text-headline-medium text-text-primary">
            {motif_metadata.historical_era}
          </p>
          <p className="text-body-2-regular text-text-secondary">
            {motif_metadata.identified_style}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center gap-2 text-text-secondary">
            <RiBankLine className="size-4 text-foreground-icon-tertiary" aria-hidden />
            <span className="text-caption-1-semibold">Kiln / Workshop Lineage</span>
          </div>
          <p className="text-headline-medium text-text-primary">
            {motif_metadata.provenance_region}
          </p>
          <p className="text-body-2-regular text-text-secondary">
            {motif_metadata.kiln_or_workshop}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
          <div className="flex items-center gap-2 text-text-secondary">
            <RiCompass3Line
              className="size-4 text-foreground-icon-tertiary"
              aria-hidden
            />
            <span className="text-caption-1-semibold">Crystallographic Group</span>
          </div>
          <div className="flex items-center gap-2">
            <span dir="ltr" className="text-title-2-medium text-text-primary">
              {geometry_descriptor.symmetry_group}
            </span>
            <Chip variant="caption" color="cyan">
              {geometry_descriptor.relief_depth_mm}mm relief
            </Chip>
          </div>
          <p className="text-body-2-regular text-text-secondary">
            {payload.generative_framework.technique}
          </p>
        </div>
      </section>

      {/* Motif Iconography & Structural Symbolism Table */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-headline-medium text-text-primary">
              Iconographic & Geometric Breakdown
            </h3>
            <p className="text-body-2-regular text-text-secondary">
              Detected visual elements mapped to Straits terminology and structural UI roles.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {motif_metadata.primary_elements.map((el) => (
              <Chip key={el} variant="caption" color="soft">
                {el}
              </Chip>
            ))}
          </div>
        </div>

        <Table aria-label="Detected motif symbolism">
          <TableHeader>
            <TableColumn id="element" isRowHeader>
              Motif Element
            </TableColumn>
            <TableColumn id="term">Straits / Malay Term</TableColumn>
            <TableColumn id="role">Structural Role</TableColumn>
            <TableColumn id="meaning">Cultural Meaning</TableColumn>
          </TableHeader>
          <TableBody>
            {motif_metadata.element_symbolism.map((item, idx) => (
              <TableRow key={`${item.element}-${idx}`} id={`motif-${idx}`}>
                <TableCell id="element">
                  <span className="text-body-medium text-text-primary">
                    {item.element}
                  </span>
                </TableCell>
                <TableCell id="term">
                  <span className="text-body-2-medium text-text-secondary">
                    {item.local_term}
                  </span>
                </TableCell>
                <TableCell id="role">
                  <Chip variant="caption" color="neutral">
                    {ROLE_LABELS[item.geometric_role] ?? item.geometric_role}
                  </Chip>
                </TableCell>
                <TableCell id="meaning">
                  <span className="text-body-2-regular text-text-secondary">
                    {item.cultural_meaning}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      {/* Frontier Quartet #3: Gemini 4 Thought Summaries & Sandbox Python Colorimetry */}
      <section className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RiCodeSSlashLine
              className="size-4 text-foreground-icon-secondary"
              aria-hidden
            />
            <h3 className="text-headline-medium text-text-primary">
              Gemini 4 Archivist Reasoning & Sandbox Colorimetry
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <Chip variant="caption" color="blue">
              <bdi dir="ltr">{sandbox_telemetry.model_used}</bdi>
            </Chip>
            {sandbox_telemetry.duration_ms != null && (
              <Chip variant="caption" color="soft">
                <bdi dir="ltr">{sandbox_telemetry.duration_ms}ms</bdi>
              </Chip>
            )}
          </div>
        </div>

        <Accordion
          defaultExpandedKeys={["thoughts", "python"]}
          className="w-full"
        >
          <AccordionItem
            id="thoughts"
            title={`Archivist Reasoning Trace (${sandbox_telemetry.thought_summaries.length} steps)`}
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
              title="Sandbox Python Pixel De-Weathering Verification (code_execution)"
            >
              <div className="flex flex-col gap-2.5">
                <pre
                  dir="ltr"
                  className="overflow-x-auto rounded-xl border border-separator-border bg-background-secondary-default p-3 font-mono text-caption-1-medium text-text-primary"
                >
                  <code>{sandbox_telemetry.executed_python}</code>
                </pre>
                {sandbox_telemetry.execution_stdout && (
                  <div className="flex items-center gap-2 rounded-xl bg-background-secondary-default px-3 py-2">
                    <span className="text-caption-1-semibold text-text-secondary">
                      Stdout:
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
