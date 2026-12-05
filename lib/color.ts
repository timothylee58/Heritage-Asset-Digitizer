import type { HeritageSwatch, SHADAssetPayload } from "@/lib/types";

interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface OKLCH {
  l: number;
  c: number;
  h: number;
}

export function normalizeHex(input: string, fallback = "#2E6F6B"): string {
  const cleaned = input.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("");
    return `#${expanded.toUpperCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RGB {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16) / 255,
    g: parseInt(clean.slice(2, 4), 16) / 255,
    b: parseInt(clean.slice(4, 6), 16) / 255,
  };
}

function srgbToLinear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4);
}

export function hexToOklch(hex: string): OKLCH {
  const { r, g, b } = hexToRgb(hex);
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(a * a + bVal * bVal);
  let H = (Math.atan2(bVal, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: Math.max(0, Math.min(1, L)),
    c: Math.max(0, C),
    h: C < 0.0005 ? 0 : H,
  };
}

export function formatOklch(oklch: OKLCH): string {
  const l = oklch.l.toFixed(3);
  const c = oklch.c.toFixed(3);
  const h = oklch.h.toFixed(1);
  return `oklch(${l} ${c} ${h})`;
}

export function hexToOklchLiteral(hex: string): string {
  return formatOklch(hexToOklch(hex));
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * srgbToLinear(r) +
    0.7152 * srgbToLinear(g) +
    0.0722 * srgbToLinear(b)
  );
}

export function wcagContrast(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Generates an 11-step literal OKLCH ramp (50..950) for BoardUI runtime theming.
 * BoardUI requires literal oklch(...) strings rather than var() references.
 */
export function buildBoardUIAccentRamp(seedHex: string): Record<string, string> {
  const base = hexToOklch(seedHex);
  const steps: Array<{ stop: number; l: number; cScale: number }> = [
    { stop: 50, l: 0.972, cScale: 0.16 },
    { stop: 100, l: 0.938, cScale: 0.28 },
    { stop: 200, l: 0.882, cScale: 0.48 },
    { stop: 300, l: 0.805, cScale: 0.72 },
    { stop: 400, l: 0.715, cScale: 0.92 },
    { stop: 500, l: Math.max(0.46, Math.min(0.66, base.l)), cScale: 1.0 },
    { stop: 600, l: Math.max(0.39, Math.min(0.57, base.l - 0.08)), cScale: 0.98 },
    { stop: 700, l: 0.445, cScale: 0.88 },
    { stop: 800, l: 0.365, cScale: 0.72 },
    { stop: 900, l: 0.295, cScale: 0.56 },
    { stop: 950, l: 0.215, cScale: 0.42 },
  ];

  const vars: Record<string, string> = {};
  const peakChroma = Math.max(0.06, Math.min(0.22, base.c));
  for (const { stop, l, cScale } of steps) {
    const c = (peakChroma * cScale).toFixed(3);
    vars[`--color-accent-${stop}`] = `oklch(${l.toFixed(3)} ${c} ${base.h.toFixed(1)})`;
  }
  return vars;
}

function slugifyToken(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "pigment"
  );
}

export function buildTailwindV3Config(swatches: HeritageSwatch[]): string {
  const entries = swatches
    .map((s, idx) => {
      const stop = (idx + 1) * 100;
      return `        ${stop}: "${s.restored_hex}", // ${s.name} (weathered: ${s.weathered_hex})`;
    })
    .join("\n");

  return `// tailwind.config.ts
export default {
  theme: {
    extend: {
      colors: {
        heritage: {
${entries}
        },
      },
    },
  },
};`;
}

export function buildTailwindV4ThemeCss(
  specimenTitle: string,
  swatches: HeritageSwatch[],
): string {
  const lines = swatches.map((s) => {
    const slug = slugifyToken(s.name);
    return `  --color-straits-${slug}: ${s.restored_oklch}; /* ${s.restored_hex} · ${s.role} */`;
  });
  const weatheredLines = swatches.map((s) => {
    const slug = slugifyToken(s.name);
    return `  --color-straits-${slug}-patina: ${s.weathered_oklch}; /* ${s.weathered_hex} */`;
  });

  return `/* SHAD Tailwind CSS v4 Theme — ${specimenTitle} */
@theme {
${lines.join("\n")}

  /* Physical Weathered Patina Variants */
${weatheredLines.join("\n")}
}`;
}

export function buildW3CDesignTokensJson(
  specimenTitle: string,
  swatches: HeritageSwatch[],
): string {
  const restored: Record<string, unknown> = {};
  const weathered: Record<string, unknown> = {};

  for (const s of swatches) {
    const slug = slugifyToken(s.name);
    restored[slug] = {
      $type: "color",
      $value: s.restored_hex,
      $description: `${s.name} (${s.role}) — ${s.ai_usage_note}`,
      $extensions: {
        "org.shad.oklch": s.restored_oklch,
        "org.shad.coveragePct": s.coverage_pct,
      },
    };
    weathered[slug] = {
      $type: "color",
      $value: s.weathered_hex,
      $description: `As-photographed weathered patina of ${s.name}`,
      $extensions: {
        "org.shad.oklch": s.weathered_oklch,
      },
    };
  }

  return JSON.stringify(
    {
      $schema: "https://tr.designtokens.org/format/",
      straitsHeritage: {
        $description: specimenTitle,
        restored,
        weathered,
      },
    },
    null,
    2,
  );
}

export function enrichHeritageSwatch(raw: {
  name: string;
  role: HeritageSwatch["role"];
  weathered_hex: string;
  restored_hex: string;
  coverage_pct: number;
  ai_usage_note?: string;
  sample_point?: { x: number; y: number };
}, index: number): HeritageSwatch {
  const weathered_hex = normalizeHex(raw.weathered_hex, "#6E7B78");
  const restored_hex = normalizeHex(raw.restored_hex, weathered_hex);
  const defaultPoints = [
    { x: 0.5, y: 0.5 },
    { x: 0.24, y: 0.24 },
    { x: 0.76, y: 0.28 },
    { x: 0.32, y: 0.74 },
    { x: 0.68, y: 0.68 },
  ];
  const pt = raw.sample_point ?? defaultPoints[index % defaultPoints.length];

  return {
    name: raw.name,
    role: raw.role,
    weathered_hex,
    restored_hex,
    restored_oklch: hexToOklchLiteral(restored_hex),
    weathered_oklch: hexToOklchLiteral(weathered_hex),
    wcag_on_light: wcagContrast(restored_hex, "#FAF8F5"),
    wcag_on_dark: wcagContrast(restored_hex, "#141413"),
    coverage_pct: Math.max(2, Math.min(90, Math.round(raw.coverage_pct))),
    ai_usage_note:
      raw.ai_usage_note ||
      (raw.role === "ground"
        ? "Use for quiet surface grounds, tile fields, and container fills."
        : raw.role === "relief_outline"
          ? "Use for hairline borders, dividers, and high-contrast strokes."
          : "Use for primary interactive accents, focal glyphs, and status highlights."),
    sample_point: {
      x: Math.max(0.08, Math.min(0.92, pt.x)),
      y: Math.max(0.08, Math.min(0.92, pt.y)),
    },
  };
}

export function synthesizeFrameworkPrompts(
  payload: Pick<
    SHADAssetPayload,
    "motif_metadata" | "color_system" | "generative_framework" | "geometry_descriptor"
  >,
): { ui_engine_prompt: string; three_d_material_prompt: string } {
  const paletteList = payload.color_system.swatches
    .map((s) => `${s.name} (${s.restored_hex} / ${s.restored_oklch}, role: ${s.role})`)
    .join("; ");

  const ui_engine_prompt = [
    `Design System Target: ${payload.motif_metadata.identified_style} (${payload.motif_metadata.historical_era}, ${payload.motif_metadata.provenance_region}).`,
    `Structural Symmetry: ${payload.geometry_descriptor.symmetry_group} crystallographic repeat — ${payload.generative_framework.layout}`,
    `Motif Vocabulary: ${payload.generative_framework.motifs}`,
    `Semantic Color Tokens: ${paletteList}.`,
    `Craft & Surface Rules: ${payload.generative_framework.technique} ${payload.generative_framework.palette}`,
    `Cultural Guardrails: ${payload.generative_framework.constraints}`,
  ].join("\n");

  const three_d_material_prompt = [
    `Seamless 1:1 orthographic PBR heritage material of ${payload.motif_metadata.specimen_title} (${payload.motif_metadata.identified_style}).`,
    `Medium & Relief: ${payload.generative_framework.technique} Relief profile: ${payload.geometry_descriptor.relief_profile} (${payload.geometry_descriptor.relief_depth_mm}mm ridge elevation, roughness ${payload.geometry_descriptor.glaze_roughness}).`,
    `Symmetry & Tiling: Exact ${payload.geometry_descriptor.symmetry_group} wallpaper group, seamless edge-matched UV boundaries, ${payload.generative_framework.motifs}`,
    `Albedo Pigments: ${payload.color_system.hex_palette.join(", ")}.`,
    `Constraints: Orthographic top-down capture, even studio lighting for albedo, crisp normal/height channels, ${payload.generative_framework.constraints}`,
  ].join(" ");

  return { ui_engine_prompt, three_d_material_prompt };
}
