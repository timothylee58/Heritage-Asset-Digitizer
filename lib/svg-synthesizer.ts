import type { SHADAssetPayload } from "@/lib/types";

export interface TileSvgOptions {
  mode: "restored" | "weathered";
  repeat?: number;
  groutWidth?: number;
  showWeatheringOverlay?: boolean;
}

function pickRoleColor(
  payload: SHADAssetPayload,
  role: SHADAssetPayload["color_system"]["swatches"][number]["role"],
  mode: "restored" | "weathered",
  fallbackIndex: number,
): string {
  const swatches = payload.color_system.swatches;
  const match = swatches.find((s) => s.role === role) ?? swatches[fallbackIndex % swatches.length];
  if (!match) return mode === "restored" ? "#1E6B68" : "#557C79";
  return mode === "restored" ? match.restored_hex : match.weathered_hex;
}

function buildUnitCellPrimitives(
  payload: SHADAssetPayload,
  colors: {
    ground: string;
    primary: string;
    secondary: string;
    accent: string;
    outline: string;
  },
): string {
  const { archetype, petal_count, isen_micro_pattern } = payload.geometry_descriptor;
  const petals = Math.max(4, Math.min(12, petal_count || 8));
  const strokeW =
    payload.geometry_descriptor.relief_profile === "cuerda_seca_ridge" ? 2.2 : 1.3;

  const isenOverlay =
    isen_micro_pattern === "cecek_dots"
      ? `<g fill="${colors.accent}" opacity="0.72">
          <circle cx="50" cy="20" r="1.4"/><circle cx="54" cy="20" r="1.4"/><circle cx="46" cy="20" r="1.4"/>
          <circle cx="50" cy="80" r="1.4"/><circle cx="54" cy="80" r="1.4"/><circle cx="46" cy="80" r="1.4"/>
          <circle cx="20" cy="50" r="1.4"/><circle cx="20" cy="54" r="1.4"/><circle cx="20" cy="46" r="1.4"/>
          <circle cx="80" cy="50" r="1.4"/><circle cx="80" cy="54" r="1.4"/><circle cx="80" cy="46" r="1.4"/>
        </g>`
      : isen_micro_pattern === "sawut_lines"
        ? `<g stroke="${colors.outline}" stroke-width="0.8" opacity="0.55">
            <line x1="44" y1="50" x2="56" y2="50"/>
            <line x1="50" y1="44" x2="50" y2="56"/>
          </g>`
        : "";

  if (archetype === "parang_buketan_diagonal") {
    return `
      <rect width="100" height="100" fill="${colors.ground}"/>
      <g stroke="${colors.outline}" stroke-width="${strokeW}" stroke-linejoin="round">
        <path d="M-20,20 L20,-20 L35,-5 L-5,35 Z" fill="${colors.secondary}"/>
        <path d="M0,60 L60,0 L76,16 L16,76 Z" fill="${colors.primary}"/>
        <path d="M24,100 L100,24 L116,40 L40,116 Z" fill="${colors.secondary}"/>
        <path d="M64,120 L120,64 L134,78 L78,134 Z" fill="${colors.primary}"/>
        <path d="M12,48 C20,38 30,38 38,48 C30,58 20,58 12,48 Z" fill="${colors.accent}"/>
        <path d="M48,12 C56,2 66,2 74,12 C66,22 56,22 48,12 Z" fill="${colors.accent}"/>
        <path d="M52,88 C60,78 70,78 78,88 C70,98 60,98 52,88 Z" fill="${colors.accent}"/>
        <path d="M84,52 C90,44 98,44 104,52 C98,60 90,60 84,52 Z" fill="${colors.accent}"/>
      </g>
      <circle cx="25" cy="48" r="2.6" fill="${colors.ground}" stroke="${colors.outline}" stroke-width="1"/>
      <circle cx="61" cy="12" r="2.6" fill="${colors.ground}" stroke="${colors.outline}" stroke-width="1"/>
      <circle cx="65" cy="88" r="2.6" fill="${colors.ground}" stroke="${colors.outline}" stroke-width="1"/>
      ${isenOverlay}
    `;
  }

  if (archetype === "kawung_quatrefoil") {
    return `
      <rect width="100" height="100" fill="${colors.ground}"/>
      <g fill="none" stroke="${colors.outline}" stroke-width="1.2" opacity="0.35">
        <rect x="4" y="4" width="92" height="92"/>
        <circle cx="50" cy="50" r="44"/>
      </g>
      <g stroke="${colors.outline}" stroke-width="${strokeW}" stroke-linejoin="round">
        <path d="M50,50 C50,22 78,0 100,0 C100,22 78,50 50,50 Z" fill="${colors.primary}"/>
        <path d="M50,50 C22,50 0,22 0,0 C22,0 50,22 50,50 Z" fill="${colors.primary}"/>
        <path d="M50,50 C50,78 22,100 0,100 C0,78 22,50 50,50 Z" fill="${colors.primary}"/>
        <path d="M50,50 C78,50 100,78 100,100 C78,100 50,78 50,50 Z" fill="${colors.primary}"/>
        <path d="M50,18 L60,36 L50,46 L40,36 Z" fill="${colors.secondary}"/>
        <path d="M50,82 L60,64 L50,54 L40,64 Z" fill="${colors.secondary}"/>
        <path d="M18,50 L36,40 L46,50 L36,60 Z" fill="${colors.secondary}"/>
        <path d="M82,50 L64,40 L54,50 L64,60 Z" fill="${colors.secondary}"/>
        <circle cx="50" cy="50" r="8" fill="${colors.accent}"/>
        <circle cx="74" cy="26" r="3.2" fill="${colors.accent}"/>
        <circle cx="26" cy="26" r="3.2" fill="${colors.accent}"/>
        <circle cx="26" cy="74" r="3.2" fill="${colors.accent}"/>
        <circle cx="74" cy="74" r="3.2" fill="${colors.accent}"/>
      </g>
      ${isenOverlay}
    `;
  }

  if (archetype === "phoenix_peony_lattice") {
    const petalPaths: string[] = [];
    for (let i = 0; i < petals; i++) {
      const deg = (360 / petals) * i;
      petalPaths.push(
        `<path d="M50,50 C44,34 45,22 50,16 C55,22 56,34 50,50 Z" fill="${
          i % 2 === 0 ? colors.accent : colors.secondary
        }" stroke="${colors.outline}" stroke-width="${strokeW * 0.85}" transform="rotate(${deg} 50 50)"/>`,
      );
    }

    return `
      <rect width="100" height="100" fill="${colors.ground}"/>
      <polygon points="50,2 98,50 50,98 2,50" fill="${colors.primary}" stroke="${colors.outline}" stroke-width="${strokeW}"/>
      <polygon points="50,10 90,50 50,90 10,50" fill="${colors.ground}" stroke="${colors.outline}" stroke-width="1.3"/>
      <g stroke="${colors.outline}" stroke-width="${strokeW}">
        <path d="M0,0 L26,0 C22,13 13,22 0,26 Z" fill="${colors.secondary}"/>
        <path d="M100,0 L74,0 C78,13 87,22 100,26 Z" fill="${colors.secondary}"/>
        <path d="M0,100 L26,100 C22,87 13,78 0,74 Z" fill="${colors.secondary}"/>
        <path d="M100,100 L74,100 C78,87 87,78 100,74 Z" fill="${colors.secondary}"/>
      </g>
      ${petalPaths.join("\n")}
      <circle cx="50" cy="50" r="9.5" fill="${colors.primary}" stroke="${colors.outline}" stroke-width="${strokeW}"/>
      <circle cx="50" cy="50" r="4" fill="${colors.ground}"/>
      ${isenOverlay}
    `;
  }

  // Default: Peranakan Majolica floral_medallion_spandrel (p4m)
  const rosette: string[] = [];
  for (let i = 0; i < petals; i++) {
    const deg = (360 / petals) * i;
    rosette.push(
      `<path d="M50,50 C41,35 42,19 50,13 C58,19 59,35 50,50 Z" fill="${
        i % 2 === 0 ? colors.accent : colors.primary
      }" stroke="${colors.outline}" stroke-width="${strokeW * 0.85}" transform="rotate(${deg} 50 50)"/>`,
    );
  }

  return `
    <rect width="100" height="100" fill="${colors.ground}"/>
    <g stroke="${colors.outline}" stroke-width="${strokeW}" stroke-linejoin="round">
      <!-- Corner Peranakan acanthus spandrels -->
      <path d="M0,0 L30,0 C28,16 16,28 0,30 Z" fill="${colors.secondary}"/>
      <path d="M100,0 L70,0 C72,16 84,28 100,30 Z" fill="${colors.secondary}"/>
      <path d="M0,100 L30,100 C28,84 16,72 0,70 Z" fill="${colors.secondary}"/>
      <path d="M100,100 L70,100 C72,84 84,72 100,70 Z" fill="${colors.secondary}"/>
      <!-- Sulur scrolling vine ring -->
      <circle cx="50" cy="50" r="39" fill="none" stroke="${colors.secondary}" stroke-width="2.4"/>
      <path d="M50,5 L56,14 L50,20 L44,14 Z" fill="${colors.secondary}"/>
      <path d="M50,95 L56,86 L50,80 L44,86 Z" fill="${colors.secondary}"/>
      <path d="M5,50 L14,56 L20,50 L14,44 Z" fill="${colors.secondary}"/>
      <path d="M95,50 L86,56 L80,50 L86,44 Z" fill="${colors.secondary}"/>
    </g>
    ${rosette.join("\n")}
    <circle cx="50" cy="50" r="11" fill="${colors.secondary}" stroke="${colors.outline}" stroke-width="${strokeW}"/>
    <circle cx="50" cy="50" r="4.8" fill="${colors.ground}" stroke="${colors.outline}" stroke-width="1.2"/>
    ${isenOverlay}
  `;
}

export function generateHeritageSvgMarkup(
  payload: SHADAssetPayload,
  options: TileSvgOptions,
): string {
  const repeat = Math.max(1, Math.min(6, options.repeat ?? 3));
  const grout = Math.max(0, Math.min(8, options.groutWidth ?? 1.5));
  const cellSize = 100;
  const totalSize = repeat * cellSize + (repeat - 1) * grout;

  const colors = {
    ground: pickRoleColor(payload, "ground", options.mode, 0),
    primary: pickRoleColor(payload, "primary_motif", options.mode, 1),
    secondary: pickRoleColor(payload, "secondary_motif", options.mode, 2),
    accent: pickRoleColor(payload, "accent_enamel", options.mode, 3),
    outline: pickRoleColor(payload, "relief_outline", options.mode, 4),
  };

  const unitCell = buildUnitCellPrimitives(payload, colors);
  const cells: string[] = [];

  for (let row = 0; row < repeat; row++) {
    for (let col = 0; col < repeat; col++) {
      const x = col * (cellSize + grout);
      const y = row * (cellSize + grout);
      const flipX =
        payload.geometry_descriptor.symmetry_group === "p2mm" && col % 2 === 1;
      const rotateDeg =
        payload.geometry_descriptor.symmetry_group === "p4g"
          ? ((row + col) % 4) * 90
          : 0;

      const transformParts = [`translate(${x} ${y})`];
      if (flipX) {
        transformParts.push(`translate(${cellSize} 0) scale(-1 1)`);
      }
      if (rotateDeg !== 0) {
        transformParts.push(`rotate(${rotateDeg} 50 50)`);
      }

      cells.push(`<g transform="${transformParts.join(" ")}"><use href="#shad-unit-cell"/></g>`);
    }
  }

  const weatheringLayer =
    options.showWeatheringOverlay || options.mode === "weathered"
      ? `<g pointer-events="none">
          <!-- Tropical crazing network & limewash patina -->
          <path d="M0,${totalSize * 0.18} Q${totalSize * 0.34},${totalSize * 0.24} ${totalSize * 0.62},${totalSize * 0.11} T${totalSize},${totalSize * 0.29}" fill="none" stroke="#3B352E" stroke-width="0.6" opacity="0.28"/>
          <path d="M${totalSize * 0.14},0 Q${totalSize * 0.22},${totalSize * 0.45} ${totalSize * 0.09},${totalSize * 0.78} T${totalSize * 0.27},${totalSize}" fill="none" stroke="#3B352E" stroke-width="0.55" opacity="0.24"/>
          <path d="M${totalSize * 0.72},0 Q${totalSize * 0.66},${totalSize * 0.41} ${totalSize * 0.84},${totalSize * 0.69} T${totalSize * 0.76},${totalSize}" fill="none" stroke="#3B352E" stroke-width="0.5" opacity="0.22"/>
          <!-- Corner mortar chip & mineral efflorescence -->
          <polygon points="0,0 ${totalSize * 0.13},0 ${totalSize * 0.09},${totalSize * 0.06} ${totalSize * 0.04},${totalSize * 0.12} 0,${totalSize * 0.15}" fill="#C8C1B4" opacity="0.82"/>
          <circle cx="${totalSize * 0.86}" cy="${totalSize * 0.84}" r="${totalSize * 0.09}" fill="#ECE6DA" opacity="0.32"/>
          <rect width="${totalSize}" height="${totalSize}" fill="#D8CEBE" opacity="0.14"/>
        </g>`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="640" height="640" shape-rendering="geometricPrecision">
  <defs>
    <g id="shad-unit-cell" clip-path="url(#shad-cell-clip)">
      ${unitCell}
    </g>
    <clipPath id="shad-cell-clip">
      <rect width="100" height="100"/>
    </clipPath>
  </defs>
  <rect width="${totalSize}" height="${totalSize}" fill="#cfc8bc"/>
  ${cells.join("\n  ")}
  ${weatheringLayer}
</svg>`;
}

export function svgMarkupToDataUrl(svg: string): string {
  const encoded = encodeURIComponent(svg)
    .replace(/'/g, "%27")
    .replace(/"/g, "%22");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

export function generateCssBackgroundSnippet(payload: SHADAssetPayload): string {
  const unitSvg = generateHeritageSvgMarkup(payload, {
    mode: "restored",
    repeat: 1,
    groutWidth: 0,
    showWeatheringOverlay: false,
  });
  const dataUri = svgMarkupToDataUrl(unitSvg);
  return `.straits-heritage-surface {\n  background-color: ${payload.color_system.hex_palette[0] ?? "#F4EFE6"};\n  background-image: url("${dataUri}");\n  background-size: 120px 120px;\n  background-repeat: repeat;\n}`;
}
