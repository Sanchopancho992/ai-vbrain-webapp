"use client";

import type { CornerstoneModules } from "./csInit";

// -----------------------------------------------------------------------------
// A standard tool group for a NIfTI MPR viewer.
//
// Mouse bindings:
//   - Left  : Window/Level
//   - Right : Zoom
//   - Middle: Pan
//   - Wheel : Stack scroll (scrub slices)
// Length / ROI / Angle are added and can be made the primary tool on demand.
//
// NOTE ON SCROLL: binding StackScroll to the wheel makes the wheel scrub slices
// when the cursor is over a viewport. To avoid hijacking PAGE scroll (the main
// Papaya complaint), the viewer component only calls preventDefault on wheel
// events while a viewport is actually hovered - otherwise the page scrolls
// normally. See NiftiViewer.tsx.
// -----------------------------------------------------------------------------

export interface ManagedToolGroup {
  toolGroupId: string;
  toolGroup: any;
  /** Make a given tool the primary (left-button) tool. */
  setPrimaryTool: (toolName: string) => void;
  destroy: () => void;
}

export function createStandardToolGroup(
  cs: CornerstoneModules,
  toolGroupId: string
): ManagedToolGroup {
  const { tools } = cs;

  // Destroy a stale group with the same id (e.g. after fast remounts).
  const existing = tools.ToolGroupManager.getToolGroup(toolGroupId);
  if (existing) {
    try {
      tools.ToolGroupManager.destroyToolGroup(toolGroupId);
    } catch {
      /* ignore */
    }
  }

  const toolGroup = tools.ToolGroupManager.createToolGroup(toolGroupId);
  if (!toolGroup) {
    throw new Error(`Failed to create tool group ${toolGroupId}`);
  }

  const passiveTools = [
    tools.WindowLevelTool,
    tools.ZoomTool,
    tools.PanTool,
    tools.StackScrollTool,
    tools.LengthTool,
    tools.RectangleROITool,
    tools.EllipticalROITool,
    tools.AngleTool,
  ];
  for (const Tool of passiveTools) {
    toolGroup.addTool(Tool.toolName);
  }

  const { MouseBindings } = tools.Enums;
  toolGroup.setToolActive(tools.WindowLevelTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Primary }],
  });
  toolGroup.setToolActive(tools.ZoomTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Secondary }],
  });
  toolGroup.setToolActive(tools.PanTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Auxiliary }],
  });
  toolGroup.setToolActive(tools.StackScrollTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Wheel }],
  });

  const setPrimaryTool = (toolName: string) => {
    // Move the current primary tool to passive, activate the requested one.
    try {
      toolGroup.setToolPassive(tools.WindowLevelTool.toolName);
      toolGroup.setToolPassive(tools.LengthTool.toolName);
      toolGroup.setToolPassive(tools.RectangleROITool.toolName);
      toolGroup.setToolPassive(tools.EllipticalROITool.toolName);
      toolGroup.setToolPassive(tools.AngleTool.toolName);
    } catch {
      /* ignore */
    }
    toolGroup.setToolActive(toolName, {
      bindings: [{ mouseButton: MouseBindings.Primary }],
    });
  };

  const destroy = () => {
    try {
      tools.ToolGroupManager.destroyToolGroup(toolGroupId);
    } catch {
      /* ignore */
    }
  };

  return { toolGroupId, toolGroup, setPrimaryTool, destroy };
}
