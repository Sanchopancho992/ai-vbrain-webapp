"use client";

import NiftiViewer from "./NiftiViewer";

// -----------------------------------------------------------------------------
// ShowAllGrid - a responsive grid of single-plane NiftiViewers, one per
// modality. Replaces the Papaya-based ShowAll grid. Each tile uses layout="axial"
// (a single plane) to keep the number of live WebGL contexts manageable when
// many modalities are shown at once.
// -----------------------------------------------------------------------------

export interface ShowAllGridProps {
  /** Modalities to display, e.g. ["T1","T2","FLAIR","PD","SWI","DWI","ADC","MRA"]. */
  fileTypes: string[];
  reloadToken?: string | number;
  /** Min tile width in px for the auto-fit grid. */
  minTile?: number;
  tileHeight?: string;
}

const DEFAULT_MODALITIES = [
  "T1",
  "T2",
  "FLAIR",
  "PD",
  "SWI",
  "DWI",
  "ADC",
  "MRA",
];

export default function ShowAllGrid({
  fileTypes = DEFAULT_MODALITIES,
  reloadToken,
  minTile = 240,
  tileHeight = "220px",
}: ShowAllGridProps) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(auto-fit, minmax(${minTile}px, 1fr))`,
        gap: 12,
        width: "100%",
      }}
    >
      {fileTypes.map((ft) => (
        <div key={ft}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#c7cbe0",
              marginBottom: 4,
            }}
          >
            {ft}
          </div>
          <NiftiViewer
            fileType={ft}
            reloadToken={reloadToken}
            layout="axial"
            height={tileHeight}
            showToolbar={false}
          />
        </div>
      ))}
    </div>
  );
}
