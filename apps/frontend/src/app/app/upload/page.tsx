"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { message } from "antd";
import { Card, LimeButton } from "@/components/UI/Card";
import { api } from "@/lib/api";

// Upload page - matches the "Welcome" mockup: patient name/date, two drop zones
// (DICOM + NIfTI), Process/Clear, plus a "Load sample brain" shortcut that runs
// the bundled real brain through the normal upload -> process -> predict flow.

export default function UploadPage() {
  const router = useRouter();
  const [patientName, setPatientName] = useState("");
  const [scanDate, setScanDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const runFlow = async (theFile: File) => {
    setBusy(true);
    try {
      setStatusText("Uploading scan...");
      await api.uploadNifti(theFile, patientName, scanDate);
      setStatusText("Preprocessing (registration + resample)...");
      const { task_id } = await api.processNifti(patientName, scanDate);
      await api.pollTask(task_id, { onTick: () => setStatusText("Preprocessing...") });
      message.success("Scan processed - opening results");
      router.push("/app/results");
    } catch (e: any) {
      message.error(`Upload failed: ${e?.message || e}. Is the backend running?`);
      setStatusText("");
    } finally {
      setBusy(false);
    }
  };

  const onProcess = () => {
    if (!file) {
      message.warning("Choose a NIfTI file first (or use Load sample brain).");
      return;
    }
    runFlow(file);
  };

  const loadSampleBrain = async () => {
    try {
      setBusy(true);
      setStatusText("Fetching sample brain...");
      const res = await fetch("/samples/brain_t1.nii.gz");
      const blob = await res.blob();
      const sample = new File([blob], "brain_t1.nii.gz", { type: "application/gzip" });
      setFile(sample);
      setPatientName((p) => p || "Sample Patient");
      await runFlow(sample);
    } catch (e: any) {
      message.error(`Could not load sample: ${e?.message || e}`);
      setBusy(false);
      setStatusText("");
    }
  };

  const dropZone = (title: string, hint: string, accept: string, active: boolean) => (
    <label
      className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
        active
          ? "border-brand-lime/60 bg-brand-lime/5"
          : "border-panel-border hover:border-muted"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      <span className="text-[15px] font-semibold text-white underline decoration-panel-border underline-offset-4">
        {title}
      </span>
      <span className="max-w-xs text-xs leading-relaxed text-muted">{hint}</span>
      <span className="text-sm text-muted-strong">
        Drag &amp; drop or <span className="text-brand-lime">browse</span>
      </span>
      {active && file && (
        <span className="text-xs text-brand-lime">Selected: {file.name}</span>
      )}
    </label>
  );

  return (
    <Card className="animate-fade-in-up">
      <h1 className="text-[26px] font-bold text-white">Welcome to AI_vBrain</h1>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-muted">
        AI_vBrain uploads, processes, and predicts features in MRI &amp; CT images -
        enhancing clarity and analyzing structures like vasculature using multiple
        deep-learning models.
      </p>

      <p className="mt-6 text-[15px] font-semibold text-white">Upload an image to start!</p>
      <div className="my-5 h-px w-full bg-panel-border/60" />

      {/* Patient fields */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-semibold text-white">Patient Name</label>
          <input
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            className="w-full rounded-lg border border-panel-border bg-ink-700 px-4 py-3 text-white placeholder-muted outline-none focus:border-brand-lime/60"
            placeholder="e.g. Jane Doe"
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-semibold text-white">Date</label>
          <input
            type="date"
            value={scanDate}
            onChange={(e) => setScanDate(e.target.value)}
            className="w-full rounded-lg border border-panel-border bg-ink-700 px-4 py-3 text-white outline-none focus:border-brand-lime/60"
          />
        </div>
      </div>

      {/* Drop zones */}
      <p className="mb-3 mt-7 text-[15px] font-semibold text-white">Upload Your CT/MRI Files</p>
      <div className="flex flex-col gap-4 rounded-xl border border-panel-border/50 bg-ink-800 p-4 sm:flex-row">
        {dropZone(
          "DICOM folder",
          "Upload a folder of DICOM files or a zip archive. The system converts DICOM to NIfTI automatically.",
          ".zip,.dcm",
          false
        )}
        <div className="hidden w-px self-stretch bg-panel-border/60 sm:block" />
        {dropZone(
          "NIfTI file",
          "Upload a NIfTI file (.nii or .nii.gz) for direct processing.",
          ".nii,.nii.gz,.gz",
          true
        )}
      </div>

      {/* Actions */}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <LimeButton onClick={onProcess} loading={busy}>
          Process The Image
        </LimeButton>
        <LimeButton
          variant="ghost"
          onClick={() => {
            setFile(null);
            setPatientName("");
            setScanDate("");
            setStatusText("");
          }}
          disabled={busy}
        >
          Clear Image
        </LimeButton>
        <button
          onClick={loadSampleBrain}
          disabled={busy}
          className="text-sm text-muted underline decoration-panel-border underline-offset-4 hover:text-brand-lime disabled:opacity-40"
        >
          Load sample brain
        </button>
        {statusText && <span className="text-sm text-brand-lime">{statusText}</span>}
      </div>
    </Card>
  );
}
