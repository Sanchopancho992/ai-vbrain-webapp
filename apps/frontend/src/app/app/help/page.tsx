"use client";

import { Card, PageHeader } from "@/components/UI/Card";

const FAQ = [
  ["How do I analyze a scan?", "Go to Upload, add a NIfTI file (or click 'Load sample brain'), then Process. When it finishes, open Results."],
  ["Which modalities are predicted?", "From a T1 scan, AI_vBrain synthesizes T2, FLAIR, PD, SWI, DWI, ADC, MRA and a 3D vasculature segmentation."],
  ["How do I navigate the viewer?", "Left-drag moves the synchronized crosshairs, right-drag zooms, middle-drag pans, and the wheel scrolls slices. The x/y/z and intensity of the voxel under the cursor is shown under the axial view."],
  ["Is this for clinical use?", "No. AI_vBrain is a research/demonstration tool and must not be used for diagnosis."],
];

export default function HelpPage() {
  return (
    <Card className="animate-fade-in-up">
      <PageHeader title="Help" subtitle="Quick answers to common questions." />
      <div className="my-5 h-px w-full bg-panel-border/60" />
      <div className="flex flex-col gap-4">
        {FAQ.map(([q, a]) => (
          <div key={q} className="rounded-xl border border-panel-border/50 bg-ink-800 px-5 py-4">
            <p className="font-semibold text-white">{q}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{a}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
