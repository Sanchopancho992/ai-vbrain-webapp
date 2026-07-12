"use client";

import NiftiViewer from "./NiftiViewer";

// -----------------------------------------------------------------------------
// CompareViewer - prediction vs ground-truth, side by side.
//
// Each side is an independent NiftiViewer (its own rendering engine + tool group
// + volume), so they load and tear down independently. Ground-truth file types
// follow the backend convention `GT<type>Proc` (see get-nifti usage in the app).
// -----------------------------------------------------------------------------

export interface CompareViewerProps {
  /** Prediction file_type, e.g. "T2". */
  fileType: string;
  /** Ground-truth file_type; defaults to `GT<fileType>Proc`. */
  groundTruthFileType?: string;
  reloadToken?: string | number;
  layout?: "triplanar" | "axial";
  height?: string;
}

export default function CompareViewer({
  fileType,
  groundTruthFileType,
  reloadToken,
  layout = "triplanar",
  height = "340px",
}: CompareViewerProps) {
  const gtType = groundTruthFileType ?? `GT${fileType}Proc`;

  const labelStyle: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 600,
    color: "#c7cbe0",
    marginBottom: 4,
  };

  return (
    <div style={{ display: "flex", gap: 12, width: "100%" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={labelStyle}>Prediction - {fileType}</div>
        <NiftiViewer
          fileType={fileType}
          reloadToken={reloadToken}
          layout={layout}
          height={height}
        />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={labelStyle}>Ground truth - {fileType}</div>
        <NiftiViewer
          fileType={gtType}
          reloadToken={reloadToken}
          layout={layout}
          height={height}
        />
      </div>
    </div>
  );
}
