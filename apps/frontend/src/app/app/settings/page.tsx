"use client";

import { Card, PageHeader } from "@/components/UI/Card";

export default function SettingsPage() {
  return (
    <Card className="animate-fade-in-up">
      <PageHeader
        title="Settings"
        subtitle="Account and application settings will live here."
      />
      <div className="my-5 h-px w-full bg-panel-border/60" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          ["Theme", "Dark (AI_vBrain)"],
          ["Default modality", "T1"],
          ["Colormap", "Grayscale"],
          ["Session timeout", "3 hours"],
        ].map(([k, v]) => (
          <div
            key={k}
            className="flex items-center justify-between rounded-xl border border-panel-border/50 bg-ink-800 px-5 py-4"
          >
            <span className="text-sm text-muted">{k}</span>
            <span className="text-sm font-medium text-white">{v}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-muted">Editable settings are coming soon.</p>
    </Card>
  );
}
