"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

// Cornerstone touches window/WebGL, so the viewer is client-only.
const NiftiViewer = dynamic(() => import("@/components/viewer/NiftiViewer"), {
  ssr: false,
});

// -----------------------------------------------------------------------------
// Standalone viewer demo. Loads a public sample NIfTI directly (no backend / no
// login needed) so you can verify Cornerstone MPR rendering, tools, and slice
// scroll in isolation. Visit /viewer-demo.
// -----------------------------------------------------------------------------

const SAMPLES: Array<{ label: string; url: string }> = [
  // Same-origin synthetic sample (gzip) - always works offline, no CORS.
  { label: "Synthetic brain (local .nii.gz)", url: "/samples/demo_brain.nii.gz" },
  // External samples (need network + CORS-enabled host).
  {
    label: "MR Head (external)",
    url: "https://ohif-assets.s3.us-east-2.amazonaws.com/nifti/MRHead.nii",
  },
];

export default function ViewerDemoPage() {
  const [url, setUrl] = useState(SAMPLES[0].url);
  const [layout, setLayout] = useState<"triplanar" | "axial">("triplanar");

  return (
    <main style={{ padding: 24, maxWidth: 1200, margin: "0 auto", color: "#c7cbe0" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>
        NIfTI Viewer Demo (Cornerstone3D)
      </h1>
      <p style={{ fontSize: 13, opacity: 0.8, marginBottom: 16 }}>
        Loads a public sample NIfTI natively - no backend, no login. Left-drag =
        window/level, right-drag = zoom, middle-drag = pan, wheel = scroll slices.
      </p>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <select
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          style={{ padding: 6, borderRadius: 4 }}
        >
          {SAMPLES.map((s) => (
            <option key={s.url} value={s.url}>
              {s.label}
            </option>
          ))}
        </select>
        <button
          onClick={() => setLayout((l) => (l === "triplanar" ? "axial" : "triplanar"))}
          style={{ padding: "6px 12px", borderRadius: 4 }}
        >
          Layout: {layout}
        </button>
      </div>

      <NiftiViewer
        key={url + layout}
        fileType="demo"
        sourceUrl={url}
        layout={layout}
        height="420px"
      />
    </main>
  );
}
