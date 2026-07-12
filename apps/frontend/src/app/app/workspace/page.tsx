"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/UI/Card";
import { api } from "@/lib/api";

interface HistoryRow {
  patient: string;
  date: string;
  scanType: string;
}

// Placeholder history shown when the backend/admin data isn't reachable.
const DEMO_ROWS: HistoryRow[] = [
  { patient: "John Doe", date: "2024-01-01", scanType: "MRI" },
  { patient: "Jane Smith", date: "2024-01-21", scanType: "MRI" },
  { patient: "Alan Turing", date: "2024-02-03", scanType: "MRI" },
  { patient: "Ada Lovelace", date: "2024-02-19", scanType: "MRI" },
];

export default function WorkspacePage() {
  const [rows, setRows] = useState<HistoryRow[]>(DEMO_ROWS);
  const [query, setQuery] = useState("");
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    // Try to pull real prediction history from the admin API; fall back to demo.
    api
      .adminTable("user_predictions")
      .then((data: any) => {
        const recs = Array.isArray(data) ? data : data?.rows ?? [];
        if (recs.length) {
          setRows(
            recs.slice(0, 50).map((r: any) => ({
              patient: r.patient_name ?? r.user_id ?? "-",
              date: (r.created_at ?? r.date ?? "").toString().slice(0, 10),
              scanType: r.prediction_type ?? r.scan_type ?? "MRI",
            }))
          );
        }
      })
      .catch(() => {
        /* keep demo rows */
      });
  }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    const out = rows.filter(
      (r) => r.patient.toLowerCase().includes(q) || r.scanType.toLowerCase().includes(q)
    );
    out.sort((a, b) => (sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
    return out;
  }, [rows, query, sortAsc]);

  return (
    <Card className="animate-fade-in-up">
      {/* Profile header */}
      <div className="flex items-center gap-4">
        <div className="grid h-14 w-14 place-items-center rounded-xl bg-panel-hi text-2xl">👤</div>
        <div>
          <h1 className="text-xl font-bold text-white">User Name</h1>
          <p className="text-sm text-muted">Radiologist</p>
        </div>
      </div>
      <div className="my-5 h-px w-full bg-panel-border/60" />

      <div className="mb-6 flex items-center gap-4">
        <span className="text-sm font-semibold text-white">Your Team</span>
        <select className="rounded-lg border border-panel-border bg-ink-700 px-4 py-2 text-sm text-white outline-none">
          <option>Radiology Team A</option>
          <option>Radiology Team B</option>
        </select>
      </div>

      <p className="mb-3 text-[15px] font-semibold text-white">Processing History</p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="w-64 rounded-lg border border-panel-border bg-ink-700 px-4 py-2 text-sm text-white placeholder-muted outline-none focus:border-brand-lime/60"
        />
        <button
          onClick={() => setSortAsc((v) => !v)}
          className="rounded-lg border border-panel-border bg-ink-700 px-4 py-2 text-sm text-muted-strong hover:text-white"
        >
          Sort by date {sortAsc ? "↑" : "↓"}
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-panel-border/50">
        <table className="w-full text-left text-sm">
          <thead className="bg-panel-hi text-muted-strong">
            <tr>
              <th className="px-5 py-3 font-medium">Patient Name</th>
              <th className="px-5 py-3 font-medium">Date</th>
              <th className="px-5 py-3 font-medium">Scan Type</th>
              <th className="px-5 py-3 text-right font-medium">Report</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r, i) => (
              <tr key={i} className="border-t border-panel-border/40 hover:bg-panel-hi/50">
                <td className="px-5 py-3 text-white">{r.patient}</td>
                <td className="px-5 py-3 text-muted-strong">{r.date}</td>
                <td className="px-5 py-3 text-muted-strong">{r.scanType}</td>
                <td className="px-5 py-3 text-right">
                  <button className="text-brand-lime underline decoration-brand-lime/40 underline-offset-2 hover:decoration-brand-lime">
                    Download
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-center text-muted">
                  No matching records.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
