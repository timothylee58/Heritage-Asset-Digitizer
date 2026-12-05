"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

export interface Relief3DViewerHandle {
  exportGlb: (fileName: string) => Promise<void>;
}

export interface Relief3DViewerProps {
  textureUrl: string;
  roughness: number;
  reliefDepthMm: number;
  lightAzimuthDeg: number;
  isClothProfile: boolean;
}

export const Relief3DViewer = forwardRef<
  Relief3DViewerHandle,
  Relief3DViewerProps
>(function Relief3DViewer(
  { textureUrl, roughness, reliefDepthMm, lightAzimuthDeg, isClothProfile },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    roughness,
    reliefDepthMm,
    lightAzimuthDeg,
    isClothProfile,
  });
  propsRef.current = {
    roughness,
    reliefDepthMm,
    lightAzimuthDeg,
    isClothProfile,
  };

  const meshRef = useRef<THREE.Mesh | null>(null);
  const materialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);

  useImperativeHandle(ref, () => ({
    exportGlb: async (fileName: string) => {
      const targetMesh = meshRef.current;
      if (!targetMesh) {
        throw new Error("3D mesh is not initialized yet.");
      }
      const exporter = new GLTFExporter();
      const glbBuffer = await exporter.parseAsync(targetMesh, { binary: true });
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
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 440;
    const height = container.clientHeight || 340;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(0, 2.35, 3.35);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xfffaf0, 1.25);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.6);
    const rad = (propsRef.current.lightAzimuthDeg * Math.PI) / 180;
    dirLight.position.set(Math.cos(rad) * 3.6, 2.8, Math.sin(rad) * 3.6);
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.75);
    rimLight.position.set(-2.5, 1.4, -2.2);
    scene.add(rimLight);

    const slabThickness = propsRef.current.isClothProfile ? 0.04 : 0.18;
    const geometry = new THREE.BoxGeometry(2.3, slabThickness, 2.3, 48, 1, 48);

    const topMat = new THREE.MeshPhysicalMaterial({
      name: "SHAD_Heritage_Glaze",
      color: 0xffffff,
      roughness: propsRef.current.roughness,
      metalness: 0.02,
      clearcoat: propsRef.current.isClothProfile ? 0.04 : 0.88,
      clearcoatRoughness: propsRef.current.roughness * 0.7,
      bumpScale: propsRef.current.reliefDepthMm * 0.045,
    });
    materialRef.current = topMat;

    const bisqueMat = new THREE.MeshStandardMaterial({
      name: "SHAD_Terracotta_Bisque",
      color: propsRef.current.isClothProfile ? 0xd6cbb8 : 0xb88b6a,
      roughness: 0.86,
      metalness: 0.0,
    });

    const mesh = new THREE.Mesh(geometry, [
      bisqueMat,
      bisqueMat,
      topMat,
      bisqueMat,
      bisqueMat,
      bisqueMat,
    ]);
    mesh.name = "SHAD_Heritage_Specimen_Slab";
    mesh.rotation.x = 0.18;
    mesh.rotation.y = -0.34;
    scene.add(mesh);
    meshRef.current = mesh;

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotX = 0.18;
    let targetRotY = -0.34;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.009;
      targetRotX = Math.max(-0.55, Math.min(0.85, targetRotX + dy * 0.008));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.style.cursor = "grab";
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 440;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let frameId = 0;
    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      mesh.rotation.x += (targetRotX - mesh.rotation.x) * 0.14;
      mesh.rotation.y += (targetRotY - mesh.rotation.y) * 0.14;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      meshRef.current = null;
      geometry.dispose();
      topMat.dispose();
      bisqueMat.dispose();
      renderer.dispose();
    };
  }, [isClothProfile]);

  useEffect(() => {
    const mat = materialRef.current;
    if (!mat || !textureUrl) return;

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled || !materialRef.current) return;

      const colorCanvas = document.createElement("canvas");
      colorCanvas.width = 512;
      colorCanvas.height = 512;
      const ctx = colorCanvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 512, 512);

      const colorTex = new THREE.CanvasTexture(colorCanvas);
      colorTex.colorSpace = THREE.SRGBColorSpace;
      colorTex.anisotropy = 4;
      colorTex.needsUpdate = true;

      const bumpCanvas = document.createElement("canvas");
      bumpCanvas.width = 512;
      bumpCanvas.height = 512;
      const bctx = bumpCanvas.getContext("2d");
      if (bctx) {
        bctx.drawImage(colorCanvas, 0, 0);
        const imgData = bctx.getImageData(0, 0, 512, 512);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const heightVal = lum < 75 ? 245 : Math.min(220, lum * 0.82 + 25);
          d[i] = heightVal;
          d[i + 1] = heightVal;
          d[i + 2] = heightVal;
        }
        bctx.putImageData(imgData, 0, 0);
      }

      const bumpTex = new THREE.CanvasTexture(bumpCanvas);
      bumpTex.needsUpdate = true;

      materialRef.current.map?.dispose();
      materialRef.current.bumpMap?.dispose();
      materialRef.current.map = colorTex;
      materialRef.current.bumpMap = bumpTex;
      materialRef.current.needsUpdate = true;
    };
    img.src = textureUrl;

    return () => {
      cancelled = true;
    };
  }, [textureUrl]);

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.roughness = roughness;
      materialRef.current.clearcoat = isClothProfile
        ? 0.04
        : Math.max(0.15, 1 - roughness * 0.8);
      materialRef.current.clearcoatRoughness = roughness * 0.65;
      materialRef.current.bumpScale = reliefDepthMm * 0.05;
      materialRef.current.needsUpdate = true;
    }
    if (dirLightRef.current) {
      const rad = (lightAzimuthDeg * Math.PI) / 180;
      dirLightRef.current.position.set(
        Math.cos(rad) * 3.6,
        2.6,
        Math.sin(rad) * 3.6,
      );
    }
  }, [roughness, reliefDepthMm, lightAzimuthDeg, isClothProfile]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D heritage tile and textile surface viewer — drag to tilt"
      className="h-[340px] w-full overflow-hidden rounded-2xl border border-separator-border bg-background-secondary-default"
    />
  );
});
