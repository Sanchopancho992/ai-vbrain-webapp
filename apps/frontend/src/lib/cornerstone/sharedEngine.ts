"use client";

import { ensureCornerstone } from "./csInit";

// -----------------------------------------------------------------------------
// A SINGLE shared Cornerstone RenderingEngine for the whole app.
//
// A RenderingEngine owns one offscreen WebGL context and blits all of its
// viewports to on-screen canvases. Creating a separate engine per viewer (grid
// tiles + MPR panes) quickly exceeds the browser's ~16 WebGL context limit,
// which makes vtk.js's getGLInformations() read a null context and throw
// ("Cannot read properties of null (reading 'join')"). Sharing one engine keeps
// us at a single context no matter how many viewports are on screen.
//
// Viewers must therefore use engine.enableElement()/disableElement() (add/remove
// a single viewport) instead of new RenderingEngine()/setViewports()/destroy().
// -----------------------------------------------------------------------------

export const SHARED_ENGINE_ID = "ai-vbrain-shared-engine";

let engine: any = null;

export async function getSharedRenderingEngine(): Promise<any> {
  const { core } = await ensureCornerstone();
  if (!engine) {
    engine = new core.RenderingEngine(SHARED_ENGINE_ID);
  }
  return engine;
}

/** Remove a viewport from the shared engine (safe if it's already gone). */
export function disableViewport(viewportId: string) {
  try {
    engine?.disableElement(viewportId);
  } catch {
    /* ignore */
  }
}
