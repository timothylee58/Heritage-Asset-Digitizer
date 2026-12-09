"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Button as AriaButton } from "react-aria-components";
import { useReducedMotion } from "framer-motion";
import {
  RiCamera3Line,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiPauseLine,
  RiPlayLine,
  RiRefreshLine,
} from "@remixicon/react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useThemeMode } from "@/components/application/theme/theme-toggle";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { cx } from "@/utils/cx";

export type CameraViewPreset = "isometric" | "top" | "grazing";
export type StudioLightingPreset = "museum" | "shophouse" | "raking";
export type TileGridCount = 1 | 2 | 3;

export interface Relief3DViewerHandle {
  exportGlb: (fileName: string) => Promise<void>;
  capturePng: (fileName: string) => Promise<void>;
  setCameraPreset: (preset: CameraViewPreset) => void;
  resetView: () => void;
}

export interface Relief3DViewerProps {
  textureUrl: string;
  roughness: number;
  reliefDepthMm: number;
  lightAzimuthDeg: number;
  isClothProfile: boolean;
  tileGrid?: TileGridCount;
  symmetryGroup?: string;
  lightingPreset?: StudioLightingPreset;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}

const CAMERA_PRESETS: Record<
  CameraViewPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  isometric: {
    pos: [1.75, 2.15, 2.65],
    target: [0, 0.02, 0],
    label: "3/4",
  },
  top: {
    pos: [0, 3.65, 0.01],
    target: [0, 0, 0],
    label: "Top",
  },
  grazing: {
    pos: [0.45, 0.78, 2.55],
    target: [0, 0.04, 0],
    label: "Grazing",
  },
};

function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.1,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, "rgba(15, 18, 24, 0.42)");
    grad.addColorStop(0.58, "rgba(15, 18, 24, 0.18)");
    grad.addColorStop(1, "rgba(15, 18, 24, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Synthesizes 768×768 PBR textures (sRGB Albedo, Sobel Tangent-Space Normal,
 * Displacement Height, and Spatially-Varying Roughness) from a specimen image.
 */
function synthesizePbrTextures(
  img: HTMLImageElement,
  isCloth: boolean,
  maxAnisotropy: number,
): {
  colorTex: THREE.CanvasTexture;
  normalTex: THREE.DataTexture;
  heightTex: THREE.DataTexture;
  roughnessTex: THREE.DataTexture;
} {
  const size = 768;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#F3EFE6";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = maxAnisotropy;
  colorTex.needsUpdate = true;

  const pixelCount = size * size;
  const heightFloat = new Float32Array(pixelCount);
  const heightBytes = new Uint8Array(pixelCount * 4);
  const roughBytes = new Uint8Array(pixelCount * 4);
  const normalBytes = new Uint8Array(pixelCount * 4);

  const srcData = ctx?.getImageData(0, 0, size, size).data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const p = idx * 4;
      const r = srcData ? srcData[p] : 220;
      const g = srcData ? srcData[p + 1] : 215;
      const b = srcData ? srcData[p + 2] : 205;

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const maxC = Math.max(r, g, b) / 255;
      const minC = Math.min(r, g, b) / 255;
      const sat = maxC > 0.02 ? (maxC - minC) / maxC : 0;

      let h = 0.5;
      let rough = 0.4;

      if (isCloth) {
        // Woven cotton warp/weft micro-relief + canting wax-resist dye swell
        const warp = x % 4 < 2 ? 0.055 : -0.055;
        const weft = y % 4 < 2 ? 0.055 : -0.055;
        const waxLine = lum > 0.82 && sat < 0.22 ? 0.14 : 0;
        h = Math.min(1, Math.max(0, 0.46 + warp + weft + waxLine + sat * 0.12));
        rough = Math.min(1, Math.max(0.52, 0.86 - waxLine * 0.4));
      } else {
        // Majolica / cuerda seca ceramic physics:
        // Dark manganese wax-resist ridges stand proud and matte; pooled glaze
        // enamel wells sit smooth, saturated, and specular.
        const isCuerdaRidge = lum < 0.27;
        if (isCuerdaRidge) {
          h = 0.86 + (0.27 - lum) * 0.45;
          rough = 0.84;
        } else {
          h = 0.28 + lum * 0.36 + sat * 0.22;
          rough = Math.max(0.08, 0.36 - sat * 0.2 - lum * 0.06);
        }
      }

      heightFloat[idx] = h;
      const hByte = Math.round(Math.min(1, Math.max(0, h)) * 255);
      const rByte = Math.round(Math.min(1, Math.max(0, rough)) * 255);

      heightBytes[p] = hByte;
      heightBytes[p + 1] = hByte;
      heightBytes[p + 2] = hByte;
      heightBytes[p + 3] = 255;

      roughBytes[p] = rByte;
      roughBytes[p + 1] = rByte;
      roughBytes[p + 2] = rByte;
      roughBytes[p + 3] = 255;
    }
  }

  // Compute 3x3 Sobel surface gradients -> tangent-space normal map
  const strength = isCloth ? 2.4 : 4.2;
  for (let y = 0; y < size; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < size - 1 ? y + 1 : size - 1;
    for (let x = 0; x < size; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < size - 1 ? x + 1 : size - 1;

      const tl = heightFloat[ym * size + xm];
      const tc = heightFloat[ym * size + x];
      const tr = heightFloat[ym * size + xp];
      const ml = heightFloat[y * size + xm];
      const mr = heightFloat[y * size + xp];
      const bl = heightFloat[yp * size + xm];
      const bc = heightFloat[yp * size + x];
      const br = heightFloat[yp * size + xp];

      const dX = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dY = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const p = (y * size + x) * 4;
      normalBytes[p] = Math.round((nx * 0.5 + 0.5) * 255);
      normalBytes[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalBytes[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalBytes[p + 3] = 255;
    }
  }

  const normalTex = new THREE.DataTexture(normalBytes, size, size, THREE.RGBAFormat);
  normalTex.anisotropy = maxAnisotropy;
  normalTex.needsUpdate = true;

  const heightTex = new THREE.DataTexture(heightBytes, size, size, THREE.RGBAFormat);
  heightTex.needsUpdate = true;

  const roughnessTex = new THREE.DataTexture(roughBytes, size, size, THREE.RGBAFormat);
  roughnessTex.needsUpdate = true;

  return { colorTex, normalTex, heightTex, roughnessTex };
}

function tileRotationForCell(
  row: number,
  col: number,
  symmetryGroup: string,
): number {
  const parity = (row + col) % 2;
  if (symmetryGroup === "p4g") {
    return parity === 1 ? Math.PI / 2 : 0;
  }
  if (symmetryGroup === "p2") {
    return parity === 1 ? Math.PI : 0;
  }
  return 0;
}

export const Relief3DViewer = forwardRef<
  Relief3DViewerHandle,
  Relief3DViewerProps
>(function Relief3DViewer(
  {
    textureUrl,
    roughness,
    reliefDepthMm,
    lightAzimuthDeg,
    isClothProfile,
    tileGrid = 1,
    symmetryGroup = "p4m",
    lightingPreset = "museum",
    expanded = false,
    onExpandedChange,
  },
  ref,
) {
  const theme = useThemeMode();
  const prefersReducedMotion = useReducedMotion();
  const [activePreset, setActivePreset] = useState<CameraViewPreset>("isometric");
  const [autoRotate, setAutoRotate] = useState<boolean>(!prefersReducedMotion);
  const [textureLoading, setTextureLoading] = useState<boolean>(true);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const assemblyRef = useRef<THREE.Group | null>(null);
  const glazeMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const shadowMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.isometric.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.isometric.target),
    active: false,
  });

  const propsRef = useRef({
    roughness,
    reliefDepthMm,
    lightAzimuthDeg,
    isClothProfile,
    lightingPreset,
    autoRotate,
    theme,
  });
  propsRef.current = {
    roughness,
    reliefDepthMm,
    lightAzimuthDeg,
    isClothProfile,
    lightingPreset,
    autoRotate,
    theme,
  };

  const applyCameraPreset = useCallback((preset: CameraViewPreset) => {
    setActivePreset(preset);
    const cfg = CAMERA_PRESETS[preset];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
      active: true,
    };
  }, []);

  const capturePng = useCallback(async (fileName: string) => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName.endsWith(".png") ? fileName : `${fileName}.png`;
    a.click();
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      exportGlb: async (fileName: string) => {
        const targetAssembly = assemblyRef.current;
        if (!targetAssembly) {
          throw new Error("3D heritage assembly is not initialized yet.");
        }
        const exporter = new GLTFExporter();
        const glbBuffer = await exporter.parseAsync(targetAssembly, {
          binary: true,
        });
        if (!(glbBuffer instanceof ArrayBuffer)) {
          throw new Error("Expected binary GLB ArrayBuffer.");
        }
        const blob = new Blob([glbBuffer], { type: "model/gltf-binary" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName.endsWith(".glb") ? fileName : `${fileName}.glb`;
        a.click();
        URL.revokeObjectURL(url);
      },
      capturePng,
      setCameraPreset: applyCameraPreset,
      resetView: () => applyCameraPreset("isometric"),
    }),
    [applyCameraPreset, capturePng],
  );

  // Build / rebuild WebGL stage & geometry assembly
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    const initialCfg = CAMERA_PRESETS.isometric;
    camera.position.set(...initialCfg.pos);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Self-contained studio environment reflections for vitreous ceramic clearcoat
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    // OrbitControls with smooth damping, zoom clamping, and turntable support
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.panSpeed = 0.55;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.minDistance = 1.45;
    controls.maxDistance = 6.4;
    controls.minPolarAngle = 0.04;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...initialCfg.target);
    controls.autoRotate = propsRef.current.autoRotate;
    controls.autoRotateSpeed = 0.85;
    controlsRef.current = controls;

    let userInteracting = false;
    const onControlStart = () => {
      userInteracting = true;
      cameraGoalRef.current.active = false;
      renderer.domElement.style.cursor = "grabbing";
    };
    const onControlEnd = () => {
      userInteracting = false;
      renderer.domElement.style.cursor = "grab";
    };
    renderer.domElement.style.cursor = "grab";
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);

    // Three-point conservation lighting rig
    const ambient = new THREE.AmbientLight(0xfffaf0, 0.85);
    scene.add(ambient);
    ambientLightRef.current = ambient;

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.45);
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
    rimLight.position.set(-2.9, 1.45, -2.4);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const fillLight = new THREE.DirectionalLight(0xfff1db, 0.6);
    fillLight.position.set(-1.6, 2.2, 2.4);
    scene.add(fillLight);
    fillLightRef.current = fillLight;

    // Ground contact shadow plane
    const shadowTex = createSoftShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.75, 3.75);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: propsRef.current.theme === "dark" ? 0.65 : 0.42,
    });
    shadowMatRef.current = shadowMat;
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = -0.14;
    scene.add(shadowPlane);

    // Construct physical tile or textile assembly (exportable as GLB)
    const assembly = new THREE.Group();
    assembly.name = "SHAD_Heritage_Specimen_Assembly";
    const disposableGeos: THREE.BufferGeometry[] = [shadowGeo];
    const disposableMats: THREE.Material[] = [shadowMat];

    const glazeMat = new THREE.MeshPhysicalMaterial({
      name: isClothProfile ? "SHAD_Batik_Cotton_Weave" : "SHAD_Majolica_Glaze",
      color: 0xffffff,
      roughness: propsRef.current.roughness,
      metalness: 0.01,
      ior: isClothProfile ? 1.46 : 1.54,
      clearcoat: isClothProfile ? 0.03 : Math.max(0.22, 1 - propsRef.current.roughness * 0.72),
      clearcoatRoughness: propsRef.current.roughness * 0.55,
      sheen: isClothProfile ? 0.48 : 0.0,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xf6efe2),
      envMapIntensity: isClothProfile ? 0.45 : 1.25,
      normalScale: new THREE.Vector2(1, 1),
      displacementScale: isClothProfile
        ? 0.014
        : Math.min(0.085, propsRef.current.reliefDepthMm * 0.028),
      displacementBias: -0.008,
    });
    glazeMatRef.current = glazeMat;
    disposableMats.push(glazeMat);

    const assemblySpan = tileGrid === 1 ? 2.18 : tileGrid === 2 ? 2.46 : 2.64;

    if (isClothProfile) {
      // Conservation teakwood mount + subtly draped high-density woven cotton swatch
      const frameGeo = new RoundedBoxGeometry(
        assemblySpan + 0.1,
        0.045,
        assemblySpan + 0.1,
        3,
        0.014,
      );
      const frameMat = new THREE.MeshStandardMaterial({
        name: "SHAD_Teak_Conservation_Stretcher",
        color: 0x5c4332,
        roughness: 0.74,
        metalness: 0.04,
      });
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.position.y = -0.028;
      assembly.add(frameMesh);
      disposableGeos.push(frameGeo);
      disposableMats.push(frameMat);

      const clothSegs = 96;
      const clothGeo = new THREE.PlaneGeometry(
        assemblySpan,
        assemblySpan,
        clothSegs,
        clothSegs,
      );
      clothGeo.rotateX(-Math.PI / 2);

      if (tileGrid > 1) {
        const uv = clothGeo.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, uv.getX(i) * tileGrid, uv.getY(i) * tileGrid);
        }
      }

      // Gentle natural textile drape wave
      const pos = clothGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const pz = pos.getZ(i);
        const wave =
          Math.sin(px * 2.4) * Math.cos(pz * 2.1) * 0.014 +
          Math.sin((px + pz) * 4.2) * 0.004;
        pos.setY(i, pos.getY(i) + wave);
      }
      clothGeo.computeVertexNormals();

      const clothMesh = new THREE.Mesh(clothGeo, glazeMat);
      clothMesh.name = "SHAD_Batik_Textile_Surface";
      clothMesh.position.y = 0.004;
      assembly.add(clothMesh);
      disposableGeos.push(clothGeo);
    } else {
      // Architectural lime-mortar dado bed + beveled terracotta tiles + displaced glaze caps
      const groutGap = tileGrid === 1 ? 0 : 0.036;
      const unitSize = (assemblySpan - groutGap * (tileGrid - 1)) / tileGrid;
      const tileThickness = tileGrid === 1 ? 0.155 : 0.125;

      if (tileGrid > 1) {
        const mortarBedGeo = new RoundedBoxGeometry(
          assemblySpan + 0.09,
          0.065,
          assemblySpan + 0.09,
          3,
          0.016,
        );
        const mortarMat = new THREE.MeshStandardMaterial({
          name: "SHAD_Lime_Mortar_Dado_Bed",
          color: 0xcfc7b8,
          roughness: 0.94,
          metalness: 0.0,
        });
        const mortarBed = new THREE.Mesh(mortarBedGeo, mortarMat);
        mortarBed.position.y = -tileThickness * 0.5 - 0.012;
        assembly.add(mortarBed);
        disposableGeos.push(mortarBedGeo);
        disposableMats.push(mortarMat);
      }

      const bisqueGeo = new RoundedBoxGeometry(
        unitSize,
        tileThickness,
        unitSize,
        4,
        0.022,
      );
      const bisqueMat = new THREE.MeshStandardMaterial({
        name: "SHAD_Terracotta_Bisque_Body",
        color: 0xb68665,
        roughness: 0.86,
        metalness: 0.0,
      });
      disposableGeos.push(bisqueGeo);
      disposableMats.push(bisqueMat);

      const capInset = unitSize * 0.972;
      const capSegs = tileGrid === 1 ? 84 : 56;
      const capGeo = new THREE.PlaneGeometry(capInset, capInset, capSegs, capSegs);
      capGeo.rotateX(-Math.PI / 2);
      disposableGeos.push(capGeo);

      const startOffset = -assemblySpan / 2 + unitSize / 2;

      for (let r = 0; r < tileGrid; r++) {
        for (let c = 0; c < tileGrid; c++) {
          const tileGroup = new THREE.Group();
          tileGroup.name = `SHAD_Tile_${r + 1}_${c + 1}`;
          tileGroup.position.set(
            startOffset + c * (unitSize + groutGap),
            0,
            startOffset + r * (unitSize + groutGap),
          );

          const bodyMesh = new THREE.Mesh(bisqueGeo, bisqueMat);
          bodyMesh.position.y = -0.004;
          tileGroup.add(bodyMesh);

          const glazeCap = new THREE.Mesh(capGeo, glazeMat);
          glazeCap.position.y = tileThickness * 0.5 - 0.003;
          glazeCap.rotation.y = tileRotationForCell(r, c, symmetryGroup);
          tileGroup.add(glazeCap);

          assembly.add(tileGroup);
        }
      }
    }

    scene.add(assembly);
    assemblyRef.current = assembly;

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let frameId = 0;
    const animate = () => {
      frameId = window.requestAnimationFrame(animate);

      const goal = cameraGoalRef.current;
      if (goal.active && !userInteracting) {
        camera.position.lerp(goal.pos, 0.11);
        controls.target.lerp(goal.target, 0.11);
        if (
          camera.position.distanceTo(goal.pos) < 0.008 &&
          controls.target.distanceTo(goal.target) < 0.008
        ) {
          camera.position.copy(goal.pos);
          controls.target.copy(goal.target);
          goal.active = false;
        }
      }

      controls.autoRotate = propsRef.current.autoRotate && !userInteracting && !goal.active;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      ro.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.dispose();

      glazeMat.map?.dispose();
      glazeMat.normalMap?.dispose();
      glazeMat.displacementMap?.dispose();
      glazeMat.roughnessMap?.dispose();
      shadowTex.dispose();

      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();

      assemblyRef.current = null;
      glazeMatRef.current = null;
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [isClothProfile, tileGrid, symmetryGroup]);

  // Synthesize & attach high-DPI PBR maps whenever specimen texture changes
  useEffect(() => {
    if (!textureUrl) return;
    let cancelled = false;
    setTextureLoading(true);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled || !glazeMatRef.current) return;

      const maxAniso = Math.min(
        rendererRef.current?.capabilities.getMaxAnisotropy() ?? 4,
        16,
      );
      const { colorTex, normalTex, heightTex, roughnessTex } =
        synthesizePbrTextures(img, isClothProfile, maxAniso);

      if (isClothProfile && tileGrid > 1) {
        [colorTex, normalTex, heightTex, roughnessTex].forEach((t) => {
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
        });
      }

      const mat = glazeMatRef.current;
      mat.map?.dispose();
      mat.normalMap?.dispose();
      mat.displacementMap?.dispose();
      mat.roughnessMap?.dispose();

      mat.map = colorTex;
      mat.normalMap = normalTex;
      mat.displacementMap = heightTex;
      mat.roughnessMap = roughnessTex;
      mat.needsUpdate = true;
      setTextureLoading(false);
    };
    img.onerror = () => {
      if (!cancelled) setTextureLoading(false);
    };
    img.src = textureUrl;

    return () => {
      cancelled = true;
    };
  }, [textureUrl, isClothProfile, tileGrid]);

  // Live update material physics, lighting rig, and dark/light gallery mood
  useEffect(() => {
    const mat = glazeMatRef.current;
    if (mat) {
      mat.roughness = roughness;
      mat.clearcoat = isClothProfile
        ? 0.03
        : Math.max(0.18, 1 - roughness * 0.75);
      mat.clearcoatRoughness = roughness * 0.55;
      const normalBoost = isClothProfile
        ? 0.75 + reliefDepthMm * 0.35
        : 0.55 + reliefDepthMm * 0.95;
      mat.normalScale.set(normalBoost, normalBoost);
      mat.displacementScale = isClothProfile
        ? 0.012 + reliefDepthMm * 0.008
        : Math.min(0.095, reliefDepthMm * 0.03);
      mat.needsUpdate = true;
    }

    const rad = (lightAzimuthDeg * Math.PI) / 180;
    const key = keyLightRef.current;
    const ambient = ambientLightRef.current;
    const rim = rimLightRef.current;
    const fill = fillLightRef.current;

    if (key && ambient && rim && fill) {
      if (lightingPreset === "raking") {
        // Low-elevation oblique conservation beam to reveal micro-relief & crazing
        key.color.setHex(0xfffcf5);
        key.intensity = 3.35;
        key.position.set(Math.cos(rad) * 4.4, 0.88, Math.sin(rad) * 4.4);
        ambient.color.setHex(0xeef2ff);
        ambient.intensity = theme === "dark" ? 0.32 : 0.45;
        rim.color.setHex(0x93c5fd);
        rim.intensity = 1.05;
        fill.intensity = 0.22;
      } else if (lightingPreset === "shophouse") {
        // Warm Straits afternoon courtyard light + terracotta bounce
        key.color.setHex(0xffdfba);
        key.intensity = 2.75;
        key.position.set(Math.cos(rad) * 3.5, 2.25, Math.sin(rad) * 3.5);
        ambient.color.setHex(0xfff3e0);
        ambient.intensity = theme === "dark" ? 0.62 : 0.85;
        rim.color.setHex(0xfde68a);
        rim.intensity = 0.75;
        fill.color.setHex(0xfed7aa);
        fill.intensity = 0.65;
      } else {
        // Balanced 5200K archival museum gallery studio
        key.color.setHex(0xffffff);
        key.intensity = 2.45;
        key.position.set(Math.cos(rad) * 3.4, 2.85, Math.sin(rad) * 3.4);
        ambient.color.setHex(0xfffaf0);
        ambient.intensity = theme === "dark" ? 0.68 : 0.92;
        rim.color.setHex(0xdbeafe);
        rim.intensity = 0.9;
        fill.color.setHex(0xfff5e6);
        fill.intensity = 0.58;
      }
    }

    if (rendererRef.current) {
      rendererRef.current.toneMappingExposure =
        theme === "dark" ? 1.14 : 1.06;
    }
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity = theme === "dark" ? 0.68 : 0.4;
    }
  }, [
    roughness,
    reliefDepthMm,
    lightAzimuthDeg,
    isClothProfile,
    lightingPreset,
    theme,
  ]);

  const physicalSpanMm = tileGrid * 200;

  return (
    <div
      className={cx(
        "relative w-full overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default transition-[height] duration-200 ease-out",
        expanded ? "h-128 sm:h-148" : "h-96 sm:h-112",
      )}
    >
      {/* Subtle studio radial backdrop riding BoardUI semantic surface tokens */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background-primary-default/55 via-transparent to-background-tertiary-default/60"
      />

      {/* Three.js WebGL Stage */}
      <div
        ref={containerRef}
        role="img"
        aria-label="Interactive 3D heritage tile and textile PBR studio — drag to orbit, scroll to zoom"
        className="relative z-10 size-full"
      />

      {/* Top-Start Archival Optical Telemetry HUD */}
      <div className="pointer-events-none absolute top-3 start-3 z-20 flex flex-col gap-1 rounded-xl border border-border-button-default bg-background-primary-default/90 px-3 py-2 shadow-xs backdrop-blur-xs">
        <div className="flex items-center gap-2">
          <span
            dir="ltr"
            className="font-mono text-caption-1-semibold text-text-primary"
          >
            {symmetryGroup} · {physicalSpanMm}×{physicalSpanMm}mm
          </span>
          <span className="text-caption-2-medium text-text-tertiary">
            ({tileGrid}×{tileGrid} {isClothProfile ? "panel" : "dado"})
          </span>
        </div>
        <span className="text-caption-2-medium text-text-secondary">
          {isClothProfile
            ? "Hand-Drawn Cotton Weave · Sheen 0.48"
            : `Vitreous Enamel · IOR 1.54 · ${reliefDepthMm.toFixed(2)}mm relief`}
        </span>
      </div>

      {/* Top-End Camera Angle, Turntable, Snapshot & Theater Toolbar */}
      <div className="absolute top-3 end-3 z-20 flex flex-wrap items-center gap-1 rounded-xl border border-border-button-default bg-background-primary-default/90 p-1 shadow-xs backdrop-blur-xs">
        {(["isometric", "top", "grazing"] as const).map((presetKey) => {
          const isSelected = activePreset === presetKey;
          return (
            <AriaButton
              key={presetKey}
              onPress={() => applyCameraPreset(presetKey)}
              aria-pressed={isSelected}
              className={cx(
                "cursor-pointer rounded-lg px-2 py-1 text-caption-1-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                isSelected
                  ? "bg-background-secondary-default text-text-primary"
                  : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary",
              )}
            >
              {CAMERA_PRESETS[presetKey].label}
            </AriaButton>
          );
        })}

        <span aria-hidden className="mx-0.5 h-4 w-px bg-separator-border" />

        <TooltipTrigger delay={150}>
          <AriaButton
            aria-label={autoRotate ? "Pause turntable rotation" : "Start turntable rotation"}
            aria-pressed={autoRotate}
            onPress={() => setAutoRotate((v) => !v)}
            className={cx(
              "grid size-7 cursor-pointer place-items-center rounded-lg transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
              autoRotate
                ? "bg-background-secondary-default text-foreground-icon-primary"
                : "text-foreground-icon-secondary hover:bg-background-secondary-hover hover:text-foreground-icon-primary",
            )}
          >
            {autoRotate ? (
              <RiPauseLine className="size-3.5" aria-hidden />
            ) : (
              <RiPlayLine className="size-3.5" aria-hidden />
            )}
          </AriaButton>
          <Tooltip size="sm">
            {autoRotate ? "Pause turntable" : "Auto-rotate turntable"}
          </Tooltip>
        </TooltipTrigger>

        <TooltipTrigger delay={150}>
          <AriaButton
            aria-label="Reset 3D camera view"
            onPress={() => applyCameraPreset("isometric")}
            className="grid size-7 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary transition-colors duration-150 outline-none hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
          >
            <RiRefreshLine className="size-3.5" aria-hidden />
          </AriaButton>
          <Tooltip size="sm">Reset camera</Tooltip>
        </TooltipTrigger>

        <TooltipTrigger delay={150}>
          <AriaButton
            aria-label="Capture 3D render PNG"
            onPress={() => void capturePng("shad-3d-studio-render.png")}
            className="grid size-7 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary transition-colors duration-150 outline-none hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
          >
            <RiCamera3Line className="size-3.5" aria-hidden />
          </AriaButton>
          <Tooltip size="sm">Save 3D render (.PNG)</Tooltip>
        </TooltipTrigger>

        {onExpandedChange && (
          <TooltipTrigger delay={150}>
            <AriaButton
              aria-label={expanded ? "Exit theater height" : "Expand 3D studio"}
              aria-pressed={expanded}
              onPress={() => onExpandedChange(!expanded)}
              className="grid size-7 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary transition-colors duration-150 outline-none hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              {expanded ? (
                <RiFullscreenExitLine className="size-3.5" aria-hidden />
              ) : (
                <RiFullscreenLine className="size-3.5" aria-hidden />
              )}
            </AriaButton>
            <Tooltip size="sm">
              {expanded ? "Compact stage" : "Expand theater stage"}
            </Tooltip>
          </TooltipTrigger>
        )}
      </div>

      {/* Bottom-Start Gesture Legend + Texture Synthesis Indicator */}
      <div className="pointer-events-none absolute bottom-3 start-3 z-20 flex items-center gap-2 rounded-lg border border-separator-border bg-background-primary-default/85 px-2.5 py-1 backdrop-blur-xs">
        <span className="text-caption-2-medium text-text-secondary">
          {textureLoading
            ? "Synthesizing Sobel normal, displacement & roughness maps..."
            : "Drag to orbit · Scroll to zoom · Shift-drag to pan"}
        </span>
      </div>
    </div>
  );
});
