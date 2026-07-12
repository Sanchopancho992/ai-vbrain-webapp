"use client";

// -----------------------------------------------------------------------------
// Cornerstone3D bootstrap (singleton).
//
// Cornerstone touches `window`/WebGL/WASM, so it MUST only be imported in the
// browser (all callers use `dynamic(..., { ssr:false })`). This module lazily
// imports @cornerstonejs/core + tools + the NIfTI volume loader exactly once,
// registers the `nifti` image loader, and registers the tools we use. Every
// viewer component awaits `ensureCornerstone()` before doing anything.
//
// We deliberately do NOT initialize @cornerstonejs/dicom-image-loader: we load
// NIfTI natively, so pulling in the DICOM codecs (and their WASM assets) would
// be dead weight and a Next.js asset-serving headache.
// -----------------------------------------------------------------------------

export interface CornerstoneModules {
  core: any;
  tools: any;
  nifti: any;
}

let modules: CornerstoneModules | null = null;
let initPromise: Promise<CornerstoneModules> | null = null;

export async function ensureCornerstone(): Promise<CornerstoneModules> {
  if (modules) return modules;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // Cast the modules to `any`: Cornerstone's published types are strict and
    // evolve across patch releases (e.g. the nifti loader's signature doesn't
    // line up with ImageLoaderFn). We wrap them behind our own small helpers, so
    // treating the raw namespaces loosely here keeps the app decoupled from
    // those type churns without losing safety at our call sites.
    const core: any = await import("@cornerstonejs/core");
    await core.init();

    const tools: any = await import("@cornerstonejs/tools");
    await tools.init();

    const nifti: any = await import("@cornerstonejs/nifti-volume-loader");
    // Register the loader for the `nifti:` image-id scheme (native .nii/.nii.gz).
    core.imageLoader.registerImageLoader(
      "nifti",
      nifti.cornerstoneNiftiImageLoader
    );

    // Register the tools we use once, globally (adding is idempotent per name,
    // but we guard the whole init so it only runs a single time anyway).
    const toolList = [
      tools.WindowLevelTool,
      tools.PanTool,
      tools.ZoomTool,
      tools.StackScrollTool,
      tools.LengthTool,
      tools.RectangleROITool,
      tools.EllipticalROITool,
      tools.AngleTool,
      tools.CrosshairsTool,
      tools.ProbeTool,
      tools.TrackballRotateTool,
      tools.BrushTool,
      tools.ArrowAnnotateTool,
      tools.AnnotationEraserTool,
    ];
    for (const Tool of toolList) {
      try {
        tools.addTool(Tool);
      } catch {
        // Tool already added - safe to ignore.
      }
    }

    modules = { core, tools, nifti };
    return modules;
  })();

  return initPromise;
}

/** True once Cornerstone has finished initializing (for cheap sync checks). */
export function isCornerstoneReady(): boolean {
  return modules !== null;
}
