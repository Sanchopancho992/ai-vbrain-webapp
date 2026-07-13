"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Icon from "../UI/Icon";
import { ensureCornerstone } from "@/lib/cornerstone/csInit";
import {
  getSharedRenderingEngine,
  disableViewport,
  SHARED_ENGINE_ID,
} from "@/lib/cornerstone/sharedEngine";
import {
  fetchNiftiVolumeSource,
  fetchNiftiVolumeSourceFromUrl,
  type NiftiVolumeSource,
} from "@/lib/cornerstone/niftiSource";

// -----------------------------------------------------------------------------
// MprViewer - the full radiology multi-planar viewer matching the mockup:
//   - a large AXIAL viewport + smaller SAGITTAL / CORONAL viewports
//   - synchronized crosshairs across all three (Cornerstone CrosshairsTool)
//   - live x/y/z index + voxel intensity readout under the axial view
//   - a top toolbar (custom AI_vBrain icons) mapped to real Cornerstone tools
//   - colormap ("Colors") cycling and reference-line toggling ("Show")
// Client-only; import via dynamic(ssr:false).
// -----------------------------------------------------------------------------

let mprSeq = 0;

const COLORMAPS = ["Grayscale", "hsv", "Inferno (matplotlib)", "hot", "jet"];
const BLENDS = ["Composite", "MIP", "MinIP", "Average"] as const;

interface MprViewerProps {
  fileType: string;
  demoFallbackUrl?: string;
  reloadToken?: string | number;
}

export default function MprViewer({
  fileType,
  demoFallbackUrl,
  reloadToken,
}: MprViewerProps) {
  const axialRef = useRef<HTMLDivElement>(null);
  const sagRef = useRef<HTMLDivElement>(null);
  const corRef = useRef<HTMLDivElement>(null);

  const csRef = useRef<any>(null);
  const engineRef = useRef<any>(null);
  const toolGroupRef = useRef<any>(null);
  const sourceRef = useRef<NiftiVolumeSource | null>(null);
  const volumeRef = useRef<any>(null);
  const idsRef = useRef<any>(null);
  const segRef = useRef<string | null>(null);
  const rotationRef = useRef(0);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [activeTool, setActiveTool] = useState("Crosshairs");
  const [colormapIdx, setColormapIdx] = useState(0);
  const [blendIdx, setBlendIdx] = useState(0);
  const [invert, setInvert] = useState(false);
  const [showRefLines, setShowRefLines] = useState(true);
  const [readout, setReadout] = useState<{ x: number; y: number; z: number; v: number } | null>(null);

  if (!idsRef.current) {
    const n = ++mprSeq;
    const k = `${fileType.replace(/[^A-Za-z0-9]/g, "")}-${n}`;
    idsRef.current = {
      engineId: `mpr-eng-${k}`,
      toolGroupId: `mpr-tg-${k}`,
      axial: `mpr-ax-${k}`,
      sag: `mpr-sag-${k}`,
      cor: `mpr-cor-${k}`,
    };
  }

  // Live voxel readout on the axial viewport.
  const onAxialMouseMove = useCallback((evt: React.MouseEvent) => {
    const cs = csRef.current;
    const engine = engineRef.current;
    const vol = volumeRef.current;
    const ids = idsRef.current;
    if (!cs || !engine || !vol) return;
    try {
      const vp = engine.getViewport(ids.axial);
      if (!vp) return;
      const rect = (evt.target as HTMLElement).getBoundingClientRect();
      const canvasPos: [number, number] = [evt.clientX - rect.left, evt.clientY - rect.top];
      const world = vp.canvasToWorld(canvasPos);
      const idx = cs.utilities.transformWorldToIndex(vol.imageData, world);
      const [dx, dy, dz] = vol.dimensions;
      if (idx[0] < 0 || idx[1] < 0 || idx[2] < 0 || idx[0] >= dx || idx[1] >= dy || idx[2] >= dz) {
        return;
      }
      const scalar = vol.voxelManager
        ? vol.voxelManager.getAtIJK(idx[0], idx[1], idx[2])
        : vol.getScalarData?.()[idx[2] * dx * dy + idx[1] * dx + idx[0]];
      setReadout({ x: idx[0], y: idx[1], z: idx[2], v: Math.round(Number(scalar) || 0) });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const abort = new AbortController();

    const teardown = () => {
      const cs = csRef.current;
      if (segRef.current && cs) {
        try {
          cs.tools.segmentation.removeSegmentation(segRef.current);
        } catch {}
        try {
          cs.core.cache.removeVolumeLoadObject(segRef.current);
        } catch {}
        segRef.current = null;
      }
      try {
        toolGroupRef.current &&
          cs?.tools.ToolGroupManager.destroyToolGroup(idsRef.current.toolGroupId);
      } catch {}
      toolGroupRef.current = null;
      // Remove our viewports from the shared engine (do NOT destroy the engine).
      const ids = idsRef.current;
      [ids.axial, ids.sag, ids.cor].forEach((vid) => disableViewport(vid));
      engineRef.current = null;
      const src = sourceRef.current;
      if (src && cs) {
        try {
          cs.core.cache.removeVolumeLoadObject(src.volumeId);
        } catch {}
        src.revoke();
      }
      sourceRef.current = null;
      volumeRef.current = null;
    };

    const setup = async () => {
      setStatus("loading");
      setErrMsg("");
      try {
        const cs = await ensureCornerstone();
        csRef.current = cs;
        if (cancelled) return;
        const { core, tools } = cs;
        const ids = idsRef.current;

        // Load the volume (backend, else demo fallback).
        let source: NiftiVolumeSource;
        try {
          source = await fetchNiftiVolumeSource(fileType, { signal: abort.signal });
        } catch (e) {
          if (cancelled) return;
          if (!demoFallbackUrl) throw e;
          source = await fetchNiftiVolumeSourceFromUrl(demoFallbackUrl, { signal: abort.signal });
        }
        if (cancelled) {
          source.revoke();
          return;
        }
        sourceRef.current = source;

        const engine = await getSharedRenderingEngine();
        engineRef.current = engine;
        const O = core.Enums.OrientationAxis;
        const T = core.Enums.ViewportType;
        const vps = [
          { viewportId: ids.axial, element: axialRef.current!, type: T.ORTHOGRAPHIC, defaultOptions: { orientation: O.AXIAL } },
          { viewportId: ids.sag, element: sagRef.current!, type: T.ORTHOGRAPHIC, defaultOptions: { orientation: O.SAGITTAL } },
          { viewportId: ids.cor, element: corRef.current!, type: T.ORTHOGRAPHIC, defaultOptions: { orientation: O.CORONAL } },
        ];
        // Add each viewport to the shared engine (one WebGL context for all).
        vps.forEach((v) => {
          v.element.style.touchAction = "none";
          engine.enableElement(v);
        });

        const volume = await core.volumeLoader.createAndCacheVolume(source.volumeId, {
          imageIds: source.imageIds,
        });
        volumeRef.current = volume;
        volume.load();
        await core.setVolumesForViewports(engine, [{ volumeId: source.volumeId }], vps.map((v) => v.viewportId));
        if (cancelled) return;
        engine.renderViewports(vps.map((v) => v.viewportId));

        // Tool group with crosshairs + measurement tools.
        const tgOld = tools.ToolGroupManager.getToolGroup(ids.toolGroupId);
        if (tgOld) tools.ToolGroupManager.destroyToolGroup(ids.toolGroupId);
        const tg = tools.ToolGroupManager.createToolGroup(ids.toolGroupId);
        toolGroupRef.current = tg;

        const colors: Record<string, string> = {
          [ids.axial]: "rgb(220, 90, 90)",
          [ids.sag]: "rgb(220, 220, 90)",
          [ids.cor]: "rgb(90, 200, 120)",
        };
        tg.addTool(tools.CrosshairsTool.toolName, {
          getReferenceLineColor: (id: string) => colors[id],
          getReferenceLineControllable: () => true,
          getReferenceLineDraggableRotatable: () => true,
          getReferenceLineSlabThicknessControlsOn: () => false,
        });
        [
          tools.WindowLevelTool,
          tools.PanTool,
          tools.ZoomTool,
          tools.StackScrollTool,
          tools.LengthTool,
          tools.AngleTool,
          tools.RectangleROITool,
          tools.EllipticalROITool,
          tools.ProbeTool,
          tools.ArrowAnnotateTool,
        ].forEach((Tl: any) => tg.addTool(Tl.toolName));

        // Two named brush instances for Draw (paint) and Eraser (erase).
        try {
          tg.addToolInstance("Draw", tools.BrushTool.toolName, {
            activeStrategy: "FILL_INSIDE_CIRCLE",
            brushSize: 6,
          });
          tg.addToolInstance("Eraser", tools.BrushTool.toolName, {
            activeStrategy: "ERASE_INSIDE_CIRCLE",
            brushSize: 6,
          });
        } catch {
          /* instance already exists on hot-reload */
        }

        vps.forEach((v) => tg.addViewport(v.viewportId, SHARED_ENGINE_ID));

        const MB = tools.Enums.MouseBindings;
        tg.setToolActive(tools.CrosshairsTool.toolName, { bindings: [{ mouseButton: MB.Primary }] });
        tg.setToolActive(tools.ZoomTool.toolName, { bindings: [{ mouseButton: MB.Secondary }] });
        tg.setToolActive(tools.PanTool.toolName, { bindings: [{ mouseButton: MB.Auxiliary }] });
        tg.setToolActive(tools.StackScrollTool.toolName, { bindings: [{ mouseButton: MB.Wheel }] });

        // Segmentation labelmap so the brush has somewhere to paint.
        try {
          const segId = `seg-${ids.toolGroupId}`;
          segRef.current = segId;
          core.volumeLoader.createAndCacheDerivedLabelmapVolume(source.volumeId, {
            volumeId: segId,
          });
          tools.segmentation.addSegmentations([
            {
              segmentationId: segId,
              representation: {
                type: tools.Enums.SegmentationRepresentations.Labelmap,
                data: { volumeId: segId },
              },
            },
          ]);
          await tools.segmentation.addSegmentationRepresentations(ids.axial, [
            { segmentationId: segId, type: tools.Enums.SegmentationRepresentations.Labelmap },
          ]);
          await tools.segmentation.addSegmentationRepresentations(ids.sag, [
            { segmentationId: segId, type: tools.Enums.SegmentationRepresentations.Labelmap },
          ]);
          await tools.segmentation.addSegmentationRepresentations(ids.cor, [
            { segmentationId: segId, type: tools.Enums.SegmentationRepresentations.Labelmap },
          ]);
        } catch (segErr) {
          // Segmentation is best-effort; the viewer still works without it.
          console.warn("segmentation setup skipped:", segErr);
        }

        setActiveTool("Crosshairs");
        setStatus("ready");
      } catch (e: any) {
        if (cancelled || abort.signal.aborted) return;
        console.error(`MprViewer(${fileType})`, e);
        setErrMsg(String(e?.message || e));
        setStatus("error");
      }
    };

    setup();
    return () => {
      cancelled = true;
      abort.abort();
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileType, demoFallbackUrl, reloadToken]);

  // ---- toolbar actions ----
  // Deactivate every tool that can own the left button, then activate one.
  // `toolName` may be a tool name OR a brush instance name ("Draw"/"Eraser").
  const setPrimary = (toolName: string, label: string) => {
    const cs = csRef.current;
    const tg = toolGroupRef.current;
    if (!cs || !tg || !toolName) return;
    const { tools } = cs;
    [
      tools.CrosshairsTool.toolName, tools.WindowLevelTool.toolName, tools.LengthTool.toolName,
      tools.AngleTool.toolName, tools.RectangleROITool.toolName, tools.EllipticalROITool.toolName,
      tools.ProbeTool.toolName, tools.ArrowAnnotateTool.toolName, "Draw", "Eraser",
    ].forEach((tn: string) => {
      try { tg.setToolPassive(tn); } catch {}
    });
    tg.setToolActive(toolName, { bindings: [{ mouseButton: cs.tools.Enums.MouseBindings.Primary }] });
    setActiveTool(label);
  };

  // Rotate the in-plane view of all three panes by 90 degrees.
  const rotate = () => {
    const engine = engineRef.current;
    const ids = idsRef.current;
    if (!engine) return;
    rotationRef.current = (rotationRef.current + 90) % 360;
    [ids.axial, ids.sag, ids.cor].forEach((vid) => {
      try {
        const vp = engine.getViewport(vid);
        vp.setRotation?.(rotationRef.current);
        vp.render();
      } catch {}
    });
  };

  // Cycle the projection / slab blend mode: Composite -> MIP -> MinIP -> Average.
  const cycleOrientation = () => {
    const cs = csRef.current;
    const engine = engineRef.current;
    const ids = idsRef.current;
    if (!cs || !engine) return;
    const next = (blendIdx + 1) % BLENDS.length;
    setBlendIdx(next);
    const B = cs.core.Enums.BlendModes;
    const mode = [B.COMPOSITE, B.MAXIMUM_INTENSITY_BLEND, B.MINIMUM_INTENSITY_BLEND, B.AVERAGE_INTENSITY_BLEND][next];
    const slab = next === 0 ? 0.1 : 20; // thin for composite, thick slab for projections
    [ids.axial, ids.sag, ids.cor].forEach((vid) => {
      try {
        const vp = engine.getViewport(vid);
        vp.setBlendMode?.(mode);
        vp.setSlabThickness?.(slab);
        vp.render();
      } catch {}
    });
  };

  const cycleColormap = () => {
    const cs = csRef.current;
    const engine = engineRef.current;
    const ids = idsRef.current;
    if (!cs || !engine) return;
    const next = (colormapIdx + 1) % COLORMAPS.length;
    setColormapIdx(next);
    [ids.axial, ids.sag, ids.cor].forEach((vid) => {
      try {
        const vp = engine.getViewport(vid);
        vp.setProperties({ colormap: { name: COLORMAPS[next] } });
        vp.render();
      } catch {}
    });
  };

  // "Move" / crosshairs navigation - also the way back from any annotation tool.
  const activateCrosshairs = () => {
    setShowRefLines(true);
    setPrimary(csRef.current?.tools.CrosshairsTool.toolName, "Move");
  };

  const toggleRefLines = () => {
    const cs = csRef.current;
    const tg = toolGroupRef.current;
    if (!cs || !tg) return;
    const on = !showRefLines;
    setShowRefLines(on);
    try {
      if (on) activateCrosshairs();
      else tg.setToolDisabled(cs.tools.CrosshairsTool.toolName);
    } catch {}
  };

  const eachViewport = (fn: (vp: any) => void) => {
    const engine = engineRef.current;
    const ids = idsRef.current;
    if (!engine) return;
    [ids.axial, ids.sag, ids.cor].forEach((vid) => {
      try { fn(engine.getViewport(vid)); } catch {}
    });
  };

  const resetCameras = () => {
    rotationRef.current = 0;
    setInvert(false);
    setBlendIdx(0);
    eachViewport((vp) => {
      vp.resetCamera();
      try { vp.setProperties({ invert: false }); } catch {}
      try { vp.setRotation?.(0); } catch {}
      try {
        const cam = vp.getCamera();
        vp.setCamera({ ...cam, flipHorizontal: false, flipVertical: false });
      } catch {}
      vp.render();
    });
  };

  const toggleInvert = () => {
    const next = !invert;
    setInvert(next);
    eachViewport((vp) => { vp.setProperties({ invert: next }); vp.render(); });
  };

  const flip = (axis: "h" | "v") => {
    eachViewport((vp) => {
      const cam = vp.getCamera();
      vp.setCamera(
        axis === "h"
          ? { ...cam, flipHorizontal: !cam.flipHorizontal }
          : { ...cam, flipVertical: !cam.flipVertical }
      );
      vp.render();
    });
  };

  const goFullscreen = () => {
    const el = axialRef.current?.closest("[data-mpr-root]") as HTMLElement | null;
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
  };

  const saveScreenshot = () => {
    const engine = engineRef.current;
    const ids = idsRef.current;
    try {
      const canvas = engine?.getViewport(ids.axial)?.getCanvas?.();
      if (!canvas) return;
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${fileType}-axial.png`;
      a.click();
    } catch {}
  };

  // Inline SVG icons for actions the custom PNG set doesn't cover.
  const svg = (d: string) => (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {d.split("|").map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
  const ICONS = {
    move: svg("M12 3v18|M3 12h18|M8 7l4-4 4 4|M8 17l4 4 4-4|M7 8l-4 4 4 4|M17 8l4 4-4 4"),
    rotate: svg("M21 12a9 9 0 1 1-3-6.7|M21 3v5h-5"),
    orient: svg("M12 3l8 4-8 4-8-4 8-4z|M4 12l8 4 8-4|M4 17l8 4 8-4"),
    wl: svg("M12 3a9 9 0 1 0 0 18z|M12 3a9 9 0 0 1 0 18"),
    invert: svg("M12 3a9 9 0 0 0 0 18z|M12 3v18|M3 12h18"),
    flipH: svg("M12 3v18|M8 7l-4 5 4 5|M16 7l4 5-4 5"),
    flipV: svg("M3 12h18|M7 8l5-4 5 4|M7 16l5 4 5-4"),
  };

  // Toolbar matching the design mockup. Each button -> a real Cornerstone action.
  // `icon` = a custom PNG name; `svg` = inline icon; `stateful` = PNG has
  // _click/_unclick variants.
  type Btn = {
    label: string;
    onClick: () => void;
    icon?: string;
    stateful?: boolean;
    svg?: React.ReactNode;
    toggle?: boolean;
  };
  const T = csRef.current?.tools;
  const TOOLS: Btn[] = [
    { label: "Move", svg: ICONS.move, onClick: activateCrosshairs },
    { label: "Draw", icon: "draw", stateful: true, onClick: () => setPrimary("Draw", "Draw") },
    { label: "Eraser", icon: "erase", stateful: true, onClick: () => setPrimary("Eraser", "Eraser") },
    { label: "W/L", svg: ICONS.wl, onClick: () => setPrimary(T?.WindowLevelTool.toolName, "W/L") },
    { label: "Colors", icon: "colors", stateful: true, onClick: cycleColormap },
    { label: "Rotation", svg: ICONS.rotate, onClick: rotate },
    { label: "Orientation", svg: ICONS.orient, onClick: cycleOrientation },
    { label: "Invert", svg: ICONS.invert, onClick: toggleInvert, toggle: invert },
    { label: "Flip H", svg: ICONS.flipH, onClick: () => flip("h") },
    { label: "Flip V", svg: ICONS.flipV, onClick: () => flip("v") },
    { label: "Ruler", icon: "ruler", stateful: true, onClick: () => setPrimary(T?.LengthTool.toolName, "Ruler") },
    { label: "Add", icon: "add", stateful: true, onClick: () => setPrimary(T?.ProbeTool.toolName, "Add") },
    { label: "Show", icon: "show", stateful: true, onClick: toggleRefLines, toggle: showRefLines },
    { label: "Reset", icon: "expand", stateful: false, onClick: resetCameras },
    { label: "Full screen", icon: "fullscreen", stateful: true, onClick: goFullscreen },
    { label: "Comment", icon: "comment", stateful: true, onClick: () => setPrimary(T?.ArrowAnnotateTool.toolName, "Comment") },
    { label: "Save", icon: "save", stateful: true, onClick: saveScreenshot },
  ];

  const paneBg = "relative bg-black rounded-lg overflow-hidden";

  return (
    <div data-mpr-root className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-panel-border/50 bg-panel-hi px-2 py-2">
        {TOOLS.map((t) => {
          const active = t.toggle ?? activeTool === t.label;
          return (
            <button
              key={t.label}
              onClick={t.onClick}
              disabled={status !== "ready"}
              title={t.label}
              className={`flex min-w-[52px] flex-col items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] transition-colors ${
                active ? "bg-panel-card text-brand-lime" : "text-muted hover:bg-panel-card/60 hover:text-white"
              } disabled:opacity-40`}
            >
              {t.svg ? (
                <span className="flex h-5 w-5 items-center justify-center">{t.svg}</span>
              ) : (
                <Icon name={t.icon!} stateful={t.stateful} active={active} size={20} />
              )}
              <span>{t.label}</span>
            </button>
          );
        })}
        <div className="ml-auto pr-2 text-right text-xs text-muted">
          <div>{COLORMAPS[colormapIdx]}</div>
          <div className="text-muted-strong">{BLENDS[blendIdx]}</div>
        </div>
      </div>

      {/* Viewport grid: big axial + stacked sagittal/coronal */}
      <div className="grid h-[560px] grid-cols-1 gap-3 lg:grid-cols-[1.6fr_1fr]">
        <div className={paneBg} onMouseMove={onAxialMouseMove}>
          <div ref={axialRef} className="h-full w-full" />
          <span className="pointer-events-none absolute bottom-2 right-3 text-xs font-medium text-white/70">Axial</span>
          {readout && (
            <div className="pointer-events-none absolute bottom-2 left-3 rounded-md bg-black/50 px-2 py-1 font-mono text-[11px] leading-tight text-white/80">
              x {readout.x} &nbsp; y {readout.y} &nbsp; z {readout.z}
              <br />
              {readout.v}
            </div>
          )}
        </div>
        <div className="grid grid-rows-2 gap-3">
          <div className={paneBg}>
            <div ref={sagRef} className="h-full w-full" />
            <span className="pointer-events-none absolute bottom-2 right-3 text-xs font-medium text-white/70">Sagittal</span>
          </div>
          <div className={paneBg}>
            <div ref={corRef} className="h-full w-full" />
            <span className="pointer-events-none absolute bottom-2 right-3 text-xs font-medium text-white/70">Coronal</span>
          </div>
        </div>
      </div>

      {status !== "ready" && (
        <p className="text-sm text-muted">
          {status === "loading" ? `Loading ${fileType}...` : `Failed to load ${fileType}: ${errMsg}`}
        </p>
      )}
    </div>
  );
}
