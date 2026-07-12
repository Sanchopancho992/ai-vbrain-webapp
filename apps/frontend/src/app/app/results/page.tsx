"use client";

import Link from "next/link";
import dynamic from "next/dynamic";

const NiftiViewer = dynamic(() => import("@/components/viewer/NiftiViewer"), {
  ssr: false,
});

const SAMPLE = "/samples/brain_t1.nii.gz";

// Modalities shown in the "All" results view.
const MODALITIES: { key: string; label: string; blurb: string }[] = [
  { key: "T1", label: "T1", blurb: "T1-weighted anatomical reference." },
  { key: "T2", label: "T2", blurb: "T2-weighted - fluid appears bright." },
  { key: "FLAIR", label: "FLAIR", blurb: "Fluid-attenuated; lesions stand out." },
  { key: "PD", label: "PD", blurb: "Proton-density weighting." },
  { key: "SWI", label: "SWI", blurb: "Susceptibility-weighted imaging." },
  { key: "DWI", label: "DWI", blurb: "Diffusion-weighted imaging." },
  { key: "ADC", label: "ADC", blurb: "Apparent diffusion coefficient map." },
  { key: "MRA", label: "MRA", blurb: "MR angiography of the vasculature." },
];

export default function ResultsPage() {
  return (
    <div className="animate-fade-in-up">
      {/* Notice of Lesion banner */}
      <div className="mb-6 rounded-xl border border-maroon-text/20 bg-maroon px-6 py-4">
        <p className="font-semibold text-maroon-text">Notice of Lesion</p>
        <p className="mt-1 text-sm leading-relaxed text-maroon-text/80">
          Predicted findings are for research and demonstration only and must be
          reviewed by a qualified radiologist. Select a modality to open the full
          multi-planar viewer.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {MODALITIES.map((m) => (
          <Link
            key={m.key}
            href={`/app/results/${m.key}`}
            className="group overflow-hidden rounded-2xl border border-panel-border/50 bg-panel-card transition-colors hover:border-brand-lime/50"
          >
            <div className="flex items-center justify-between border-b border-panel-border/50 bg-panel-hi px-5 py-3">
              <span className="text-[15px] font-bold text-white">{m.label}</span>
              <span className="grid h-5 w-5 place-items-center rounded-full border border-muted/40 text-[11px] text-muted">
                ?
              </span>
            </div>
            <div className="p-3">
              <NiftiViewer
                fileType={m.key}
                demoFallbackUrl={SAMPLE}
                layout="axial"
                height="240px"
                showToolbar={false}
              />
            </div>
            <p className="px-5 pb-4 text-xs text-muted">{m.blurb}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
