"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Card } from "@/components/UI/Card";

const MprViewer = dynamic(() => import("@/components/viewer/MprViewer"), {
  ssr: false,
});
const VolumeViewer3D = dynamic(() => import("@/components/viewer/VolumeViewer3D"), {
  ssr: false,
});

const SAMPLE = "/samples/brain_t1.nii.gz";

const INFO: Record<string, string> = {
  T1: "T1-weighted images use short TE/TR; contrast and brightness are determined mainly by T1 tissue properties - the standard anatomical reference.",
  T2: "T2-weighted images use longer TE/TR; fluid appears bright, useful for highlighting edema and many lesions.",
  FLAIR: "Fluid-attenuated inversion recovery suppresses CSF signal so periventricular lesions stand out.",
  PD: "Proton-density weighting balances T1/T2 contrast to emphasize tissue proton concentration.",
  SWI: "Susceptibility-weighted imaging is sensitive to blood products and calcification.",
  DWI: "Diffusion-weighted imaging reflects water diffusion - key for acute ischemia.",
  ADC: "The apparent diffusion coefficient map quantifies diffusion from the DWI series.",
  MRA: "MR angiography visualizes the cerebral vasculature.",
  vasculature: "3D vasculature segmentation extracted from the MRA prediction.",
};

export default function ModalityPage({
  params,
}: {
  params: { mod: string };
}) {
  const { mod } = params;
  const label = mod === "vasculature" ? "3D vasculature" : mod.toUpperCase();
  const fileType = mod === "vasculature" ? "MRA" : mod;

  return (
    <div className="animate-fade-in-up">
      <div className="mb-4 flex items-center gap-3">
        <Link href="/app/results" className="text-sm text-muted hover:text-brand-lime">
          ‹ Results
        </Link>
        <span className="text-muted">/</span>
        <h1 className="text-xl font-bold text-white">{label}</h1>
      </div>

      <Card padded={false} className="p-4">
        {mod === "vasculature" ? (
          <VolumeViewer3D fileType={fileType} demoFallbackUrl={SAMPLE} defaultPreset="MR-Angio" />
        ) : (
          <MprViewer fileType={fileType} demoFallbackUrl={SAMPLE} />
        )}
      </Card>

      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">
        {INFO[mod] ?? INFO[fileType] ?? ""}
      </p>
    </div>
  );
}
