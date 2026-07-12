"use client";

import { useEffect, useRef, useState, useCallback } from "react";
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
import {
  createStandardToolGroup,
  type ManagedToolGroup,
} from "@/lib/cornerstone/toolGroup";

// -----------------------------------------------------------------------------
// NiftiViewer - a self-contained Cornerstone3D NIfTI viewer.
//
// Loads a volume for `fileType` from the backend (native NIfTI, no DICOM), shows
// it as a tri-planar MPR (axial / sagittal / coronal) or a single axial plane.
// Owns the whole lifecycle: fetch -> volume -> render -> full teardown on unmount
// or when the volume changes (destroy engine, purge volume cache, destroy tool
// group, revoke the blob URL, abort in-flight fetch). This is the clean
// replacement for the Papaya-based viewer.
//
// Must be rendered client-side only: import via
//   dynamic(() => import("@/components/viewer/NiftiViewer"), { ssr: false })
// -----------------------------------------------------------------------------

export type NiftiViewerStatus = "idle" | "loading" | "ready" | "empty" | "error";

export interface NiftiViewerProps {
  /** Backend file_type, e.g. "T1", "T2", "GTADCProc". */
  fileType: string;
  /**
   * Optional: load this NIfTI URL directly instead of the backend get-nifti
   * endpoint (used by the demo page and any "view an arbitrary file" feature).
   */
  sourceUrl?: string;
  /**
   * Optional: if the backend fetch for `fileType` fails (e.g. no backend running,
   * or the prediction doesn't exist yet), load this URL instead of showing empty.
   * Used to demo the UI with the bundled real brain when the backend is offline.
   */
  demoFallbackUrl?: string;
  /** Change this (e.g. bump after a prediction) to force a refetch/reload. */
  reloadToken?: string | number;
  /** "triplanar" = 3 MPR planes; "axial" = single axial plane (grid tiles). */
  layout?: "triplanar" | "axial";
  height?: string;
  width?: string;
  /** Show the built-in tool toolbar (default true for triplanar). */
  showToolbar?: boolean;
  onStatusChange?: (status: NiftiViewerStatus) => void;
}

// Module-level counter guarantees unique engine/tool-group/viewport ids even
// when multiple viewers share a fileType (e.g. compare + grid).
let viewerSeq = 0;

const TOOLBAR_TOOLS: Array<{ key: string; label: string }> = [
  { key: "WindowLevel", label: "W/L" },
  { key: "Pan", label: "Pan" },
  { key: "Zoom", label: "Zoom" },
  { key: "Length", label: "Length" },
  { key: "RectangleROI", label: "Rect" },
  { key: "EllipticalROI", label: "Ellipse" },
  { key: "Angle", label: "Angle" },
];

export default function NiftiViewer({
  fileType,
  sourceUrl,
  demoFallbackUrl,
  reloadToken,
  layout = "triplanar",
  height = "360px",
  width = "100%",
  showToolbar,
  onStatusChange,
}: NiftiViewerProps) {
  const axialRef = useRef<HTMLDivElement>(null);
  const sagittalRef = useRef<HTMLDivElement>(null);
  const coronalRef = useRef<HTMLDivElement>(null);

  const engineRef = useRef<any>(null);
  const toolGroupRef = useRef<ManagedToolGroup | null>(null);
  const sourceRef = useRef<NiftiVolumeSource | null>(null);

  const [status, setStatus] = useState<NiftiViewerStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [activeTool, setActiveTool] = useState<string>("WindowLevel");

  // Stable ids for this component instance.
  const idsRef = useRef<{
    engineId: string;
    toolGroupId: string;
    viewportIds: string[];
  } | null>(null);
  if (!idsRef.current) {
    const n = ++viewerSeq;
    const key = `${fileType.replace(/[^A-Za-z0-9]/g, "")}-${n}`;
    idsRef.current = {
      engineId: `nv-engine-${key}`,
      toolGroupId: `nv-tg-${key}`,
      viewportIds:
        layout === "axial"
          ? [`nv-ax-${key}`]
          : [`nv-ax-${key}`, `nv-sag-${key}`, `nv-cor-${key}`],
    };
  }

  const report = useCallback(
    (s: NiftiViewerStatus) => {
      setStatus(s);
      onStatusChange?.(s);
    },
    [onStatusChange]
  );

  useEffect(() => {
    let cancelled = false;
    const abort = new AbortController();

    const teardown = () => {
      try {
        toolGroupRef.current?.destroy();
      } catch {
        /* ignore */
      }
      toolGroupRef.current = null;

      const src = sourceRef.current;
      // Remove our viewports from the shared engine (do NOT destroy the engine).
      (idsRef.current?.viewportIds ?? []).forEach((vid) => disableViewport(vid));
      engineRef.current = null;

      // Purge this volume from the cache so GPU/CPU memory is released.
      if (src) {
        ensureCornerstone()
          .then(({ core }) => {
            try {
              core.cache.removeVolumeLoadObject(src.volumeId);
            } catch {
              /* volume may not be cached; ignore */
            }
          })
          .catch(() => {})
          .finally(() => {
            src.revoke();
          });
      }
      sourceRef.current = null;
    };

    const setup = async () => {
      report("loading");
      setErrorMsg("");
      try {
        const cs = await ensureCornerstone();
        if (cancelled) return;
        const { core } = cs;
        const { engineId, toolGroupId, viewportIds } = idsRef.current!;

        // Fetch + decode the volume first; if the file isn't there yet, show empty.
        let source: NiftiVolumeSource;
        try {
          source = sourceUrl
            ? await fetchNiftiVolumeSourceFromUrl(sourceUrl, { signal: abort.signal })
            : await fetchNiftiVolumeSource(fileType, { signal: abort.signal });
        } catch (err: any) {
          if (cancelled || abort.signal.aborted) return;
          // Fall back to a bundled demo volume so the UI is viewable when the
          // backend is offline or the prediction doesn't exist yet.
          if (demoFallbackUrl && !sourceUrl) {
            try {
              source = await fetchNiftiVolumeSourceFromUrl(demoFallbackUrl, {
                signal: abort.signal,
              });
            } catch {
              if (cancelled || abort.signal.aborted) return;
              report("empty");
              return;
            }
          } else if (/HTTP 404/.test(String(err?.message))) {
            report("empty");
            return;
          } else {
            throw err;
          }
        }
        if (cancelled) {
          source.revoke();
          return;
        }
        sourceRef.current = source;

        // Use the shared rendering engine (one WebGL context for the whole app).
        const engine = await getSharedRenderingEngine();
        engineRef.current = engine;

        const orient = core.Enums.OrientationAxis;
        const planEls: Array<{
          id: string;
          el: HTMLDivElement | null;
          orientation: any;
        }> =
          layout === "axial"
            ? [{ id: viewportIds[0], el: axialRef.current, orientation: orient.AXIAL }]
            : [
                { id: viewportIds[0], el: axialRef.current, orientation: orient.AXIAL },
                { id: viewportIds[1], el: sagittalRef.current, orientation: orient.SAGITTAL },
                { id: viewportIds[2], el: coronalRef.current, orientation: orient.CORONAL },
              ];

        const viewportInput = planEls
          .filter((p) => p.el)
          .map((p) => {
            p.el!.style.touchAction = "none";
            return {
              viewportId: p.id,
              type: core.Enums.ViewportType.ORTHOGRAPHIC,
              element: p.el!,
              defaultOptions: { orientation: p.orientation },
            };
          });

        // Add each viewport to the shared engine.
        viewportInput.forEach((v) => engine.enableElement(v));

        // Tool group.
        const tg = createStandardToolGroup(cs, toolGroupId);
        toolGroupRef.current = tg;
        for (const vpId of viewportInput.map((v) => v.viewportId)) {
          tg.toolGroup.addViewport(vpId, SHARED_ENGINE_ID);
        }

        // Create + load the volume, then attach to the viewports.
        const volume = await core.volumeLoader.createAndCacheVolume(
          source.volumeId,
          { imageIds: source.imageIds }
        );
        if (cancelled) return;
        volume.load();

        await core.setVolumesForViewports(
          engine,
          [{ volumeId: source.volumeId }],
          viewportInput.map((v) => v.viewportId)
        );
        if (cancelled) return;
        engine.renderViewports(viewportInput.map((v) => v.viewportId));

        setActiveTool("WindowLevel");
        report("ready");
      } catch (err: any) {
        if (cancelled || abort.signal.aborted) return;
        console.error(`NiftiViewer(${fileType}) failed:`, err);
        setErrorMsg(String(err?.message || err));
        report("error");
      }
    };

    setup();

    return () => {
      cancelled = true;
      abort.abort();
      teardown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileType, sourceUrl, demoFallbackUrl, reloadToken, layout]);

  const onPickTool = (toolKey: string) => {
    const tg = toolGroupRef.current;
    if (!tg) return;
    tg.setPrimaryTool(toolKey);
    setActiveTool(toolKey);
  };

  const showBar = showToolbar ?? layout === "triplanar";
  const paneStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
    background: "#000",
    borderRadius: 6,
    overflow: "hidden",
  };

  return (
    <div style={{ width, display: "flex", flexDirection: "column", gap: 8 }}>
      {showBar && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {TOOLBAR_TOOLS.map((t) => (
            <button
              key={t.key}
              onClick={() => onPickTool(t.key)}
              disabled={status !== "ready"}
              style={{
                padding: "3px 10px",
                fontSize: 12,
                borderRadius: 4,
                border: "1px solid #3c436b",
                cursor: status === "ready" ? "pointer" : "not-allowed",
                background: activeTool === t.key ? "#dcff9d" : "transparent",
                color: activeTool === t.key ? "#1b1f33" : "#c7cbe0",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div
        style={{
          position: "relative",
          display: "flex",
          gap: 6,
          height,
          width: "100%",
        }}
      >
        <div ref={axialRef} style={paneStyle} />
        {layout === "triplanar" && (
          <>
            <div ref={sagittalRef} style={paneStyle} />
            <div ref={coronalRef} style={paneStyle} />
          </>
        )}

        {(status === "loading" || status === "empty" || status === "error") && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#c7cbe0",
              fontSize: 13,
              pointerEvents: "none",
              textAlign: "center",
              padding: 12,
            }}
          >
            {status === "loading" && `Loading ${fileType}...`}
            {status === "empty" && `No ${fileType} scan available yet.`}
            {status === "error" && `Failed to load ${fileType}: ${errorMsg}`}
          </div>
        )}
      </div>
    </div>
  );
}
