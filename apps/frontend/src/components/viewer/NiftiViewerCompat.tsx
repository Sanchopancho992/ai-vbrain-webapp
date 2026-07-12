"use client";

import NiftiViewer from "./NiftiViewer";

// -----------------------------------------------------------------------------
// Drop-in replacement for the old Papaya viewer (`components/Test/test.tsx`).
//
// It exposes the SAME props Papaya used (`imageUrl`, `containerId`, `height`,
// `width`, `singleViewOnly`) so existing call sites only need their import
// swapped. Under the hood it renders the clean Cornerstone3D <NiftiViewer>,
// loading the already-fetched blob URL directly (with in-browser gunzip and
// proper teardown). New code should use <NiftiViewer> directly.
// -----------------------------------------------------------------------------

interface PapayaCompatProps {
  imageUrl: string | null;
  containerId: string;
  height?: string;
  width?: string;
  singleViewOnly?: boolean;
}

export default function NiftiViewerCompat({
  imageUrl,
  containerId,
  height = "400px",
  width = "100%",
  singleViewOnly = false,
}: PapayaCompatProps) {
  if (!imageUrl) {
    return (
      <div
        style={{
          height,
          width,
          background: "#000",
          borderRadius: 6,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#8b90ab",
          fontSize: 13,
        }}
      >
        No image loaded
      </div>
    );
  }

  return (
    <NiftiViewer
      key={imageUrl}
      fileType={containerId}
      sourceUrl={imageUrl}
      layout={singleViewOnly ? "axial" : "triplanar"}
      height={height}
      width={width}
      showToolbar={!singleViewOnly}
    />
  );
}
