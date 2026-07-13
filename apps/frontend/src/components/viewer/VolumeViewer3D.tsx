"use client";

import { useEffect, useRef, useState } from "react";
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
// VolumeViewer3D - a REAL 3D volume rendering (Cornerstone VOLUME_3D viewport +
// vtk.js volume rendering), not an MPR. Click-drag rotates the volume
// (TrackballRotateTool); the preset dropdown swaps the transfer function/VR look.
// Used for the 3D vasculature view. Client-only (dynamic ssr:false).
// -----------------------------------------------------------------------------

let seq3d = 0;

interface Props {
  fileType: string;
  demoFallbackUrl?: string;
  reloadToken?: string | number;
  /** Volume-rendering preset to start with. */
  defaultPreset?: string;
  height?: string;
}

export default function VolumeViewer3D({
  fileType,
  demoFallbackUrl,
  reloadToken,
  defaultPreset = "MR-Default",
  height = "560px",
}: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const csRef = useRef<any>(null);
  const engineRef = useRef<any>(null);
  const idsRef = useRef<any>(null);
  const sourceRef = useRef<NiftiVolumeSource | null>(null);

  const spinRef = useRef<number | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [presets, setPresets] = useState<string[]>([]);
  const [preset, setPreset] = useState(defaultPreset);
  const [spinning, setSpinning] = useState(false);

  if (!idsRef.current) {
    const n = ++seq3d;
    idsRef.current = {
      viewportId: `v3d-${fileType.replace(/[^A-Za-z0-9]/g, "")}-${n}`,
      toolGroupId: `v3d-tg-${fileType.replace(/[^A-Za-z0-9]/g, "")}-${n}`,
    };
  }

  useEffect(() => {
    let cancelled = false;
    const abort = new AbortController();
    const ids = idsRef.current;

    const teardown = () => {
      if (spinRef.current != null) {
        cancelAnimationFrame(spinRef.current);
        spinRef.current = null;
      }
      const cs = csRef.current;
      try {
        cs?.tools.ToolGroupManager.destroyToolGroup(ids.toolGroupId);
      } catch {}
      disableViewport(ids.viewportId);
      const src = sourceRef.current;
      if (src && cs) {
        try {
          cs.core.cache.removeVolumeLoadObject(src.volumeId);
        } catch {}
        src.revoke();
      }
      sourceRef.current = null;
    };

    const setup = async () => {
      setStatus("loading");
      setErrMsg("");
      try {
        const cs = await ensureCornerstone();
        csRef.current = cs;
        const { core, tools } = cs;

        // Available VR presets for the dropdown.
        try {
          const names = (core.CONSTANTS?.VIEWPORT_PRESETS ?? []).map((p: any) => p.name);
          if (names.length) setPresets(names);
        } catch {}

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
        const el = elRef.current!;
        el.style.touchAction = "none";
        engine.enableElement({
          viewportId: ids.viewportId,
          type: core.Enums.ViewportType.VOLUME_3D,
          element: el,
          defaultOptions: {
            orientation: core.Enums.OrientationAxis.CORONAL,
            background: (core.CONSTANTS?.BACKGROUND_COLORS?.slicer3D ?? [0.1, 0.1, 0.14]),
          },
        });

        const volume = await core.volumeLoader.createAndCacheVolume(source.volumeId, {
          imageIds: source.imageIds,
        });
        volume.load();
        await core.setVolumesForViewports(engine, [{ volumeId: source.volumeId }], [ids.viewportId]);
        if (cancelled) return;

        const vp = engine.getViewport(ids.viewportId);
        try {
          vp.setProperties({ preset });
        } catch {
          // Fall back to the first available preset if the requested one is absent.
          const first = (core.CONSTANTS?.VIEWPORT_PRESETS ?? [])[0]?.name;
          if (first) {
            vp.setProperties({ preset: first });
            setPreset(first);
          }
        }
        vp.render();

        // Tool group: click-drag rotates the volume.
        const tgOld = tools.ToolGroupManager.getToolGroup(ids.toolGroupId);
        if (tgOld) tools.ToolGroupManager.destroyToolGroup(ids.toolGroupId);
        const tg = tools.ToolGroupManager.createToolGroup(ids.toolGroupId);
        tg.addTool(tools.TrackballRotateTool.toolName);
        tg.addTool(tools.ZoomTool.toolName);
        tg.addTool(tools.PanTool.toolName);
        tg.addViewport(ids.viewportId, SHARED_ENGINE_ID);
        const MB = tools.Enums.MouseBindings;
        tg.setToolActive(tools.TrackballRotateTool.toolName, { bindings: [{ mouseButton: MB.Primary }] });
        tg.setToolActive(tools.ZoomTool.toolName, { bindings: [{ mouseButton: MB.Secondary }] });
        tg.setToolActive(tools.PanTool.toolName, { bindings: [{ mouseButton: MB.Auxiliary }] });

        setStatus("ready");
      } catch (e: any) {
        if (cancelled || abort.signal.aborted) return;
        console.error(`VolumeViewer3D(${fileType})`, e);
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

  const changePreset = (name: string) => {
    setPreset(name);
    const engine = engineRef.current;
    try {
      const vp = engine?.getViewport(idsRef.current.viewportId);
      vp?.setProperties({ preset: name });
      vp?.render();
    } catch {}
  };

  const getVp = () => {
    try { return engineRef.current?.getViewport(idsRef.current.viewportId); } catch { return null; }
  };

  const resetView = () => {
    const vp = getVp();
    try { vp?.resetCamera(); vp?.render(); } catch {}
  };

  // Auto-spin showcase: rotate the camera azimuth a little each frame.
  const toggleSpin = () => {
    if (spinRef.current != null) {
      cancelAnimationFrame(spinRef.current);
      spinRef.current = null;
      setSpinning(false);
      return;
    }
    setSpinning(true);
    const step = () => {
      const vp = getVp();
      try {
        const cam = vp?.getCamera?.();
        if (cam) {
          // rotate position around the focal point (azimuth)
          const a = 0.012;
          const fp = cam.focalPoint, pos = cam.position;
          const dx = pos[0] - fp[0], dz = pos[2] - fp[2];
          const nx = dx * Math.cos(a) - dz * Math.sin(a);
          const nz = dx * Math.sin(a) + dz * Math.cos(a);
          vp.setCamera({ ...cam, position: [fp[0] + nx, pos[1], fp[2] + nz] });
          vp.render();
        }
      } catch {}
      spinRef.current = requestAnimationFrame(step);
    };
    spinRef.current = requestAnimationFrame(step);
  };

  const snapshot = () => {
    const vp = getVp();
    try {
      const canvas = vp?.getCanvas?.();
      if (!canvas) return;
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${fileType}-3d.png`;
      a.click();
    } catch {}
  };

  const btn = "rounded-md border border-panel-border px-2.5 py-1 text-xs text-muted transition-colors hover:bg-panel-card hover:text-white";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-panel-border/50 bg-panel-hi px-4 py-2.5">
        <span className="mr-2 text-sm text-muted">Drag to rotate - right-drag zoom</span>
        <button className={btn} onClick={toggleSpin}>{spinning ? "Stop spin" : "Auto-spin"}</button>
        <button className={btn} onClick={resetView}>Reset view</button>
        <button className={btn} onClick={snapshot}>Snapshot</button>
        {presets.length > 0 && (
          <label className="ml-auto flex items-center gap-2 text-xs text-muted">
            Preset
            <select
              value={preset}
              onChange={(e) => changePreset(e.target.value)}
              className="rounded-md border border-panel-border bg-ink-700 px-2 py-1 text-xs text-white outline-none"
            >
              {presets.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="relative overflow-hidden rounded-lg bg-black" style={{ height }}>
        <div ref={elRef} className="h-full w-full" />
        {status !== "ready" && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
            {status === "loading" ? "Rendering 3D volume..." : `Failed: ${errMsg}`}
          </div>
        )}
      </div>
    </div>
  );
}
